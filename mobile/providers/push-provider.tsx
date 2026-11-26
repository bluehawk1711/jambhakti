import React, { useCallback, useEffect, useRef } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import {
  currentPushPlatform,
  setCurrentPushToken,
} from '@/lib/push/token';
import { useTranslation } from '@/lib/i18n';

/**
 * Owns the push lifecycle:
 *  - native permission + Android channel
 *  - direct device token (FCM on Android, APNs on iOS)
 *  - server registration/rotation
 *  - notification taps and cold-start taps
 *
 * No Expo push service or third-party relay is involved. The backend sends with
 * FCM HTTP v1 / APNs directly.
 */

let permissionPromptShown = false;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Open the web destination carried by an admin push, if present. */
function openNotificationData(data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const url = (data as { url?: unknown }).url;
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    void Linking.openURL(url).catch(() => {});
  }
}

export function PushProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.userId);

  const userIdRef = useRef<string | null>(userId);
  const syncingRef = useRef(false);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  /** Fetch the native token and upsert it for the signed-in user. */
  const syncToken = useCallback(async () => {
    if (Platform.OS === 'web' || !Device.isDevice) return;
    if (syncingRef.current) return;
    syncingRef.current = true;
    try {
      const token = await Notifications.getDevicePushTokenAsync();
      if (token.type !== 'android' && token.type !== 'ios') return;
      const value = String(token.data ?? '');
      if (!value) return;
      setCurrentPushToken(value);

      const uid = userIdRef.current;
      if (uid) {
        await api.savePushToken(uid, value, token.type);
      }
    } catch {
      // Missing google-services.json, a simulator, or a transient Firebase
      // failure. The token listener / next sign-in retries.
    } finally {
      syncingRef.current = false;
    }
  }, []);

  const ensurePermission = useCallback(async () => {
    if (Platform.OS === 'web' || !Device.isDevice) return;
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === 'granted') {
        await syncToken();
        return;
      }
      if (current.status !== 'undetermined' || permissionPromptShown) return;

      permissionPromptShown = true;
      Alert.alert(
        t('push.enableTitle', 'Turn on notifications'),
        t(
          'push.enableBody',
          'Get notified when new bhajans and playlists are added. You can change this any time in Settings.',
        ),
        [
          { text: t('common.notNow', 'Not now'), style: 'cancel' },
          {
            text: t('push.enableCta', 'Allow'),
            onPress: () => {
              void Notifications.requestPermissionsAsync({
                ios: {
                  allowAlert: true,
                  allowBadge: false,
                  allowSound: true,
                },
              })
                .then((result) => {
                  if (result.status === 'granted') return syncToken();
                })
                .catch(() => {});
            },
          },
        ],
      );
    } catch {
      // Permission APIs can fail on unusual builds; push stays optional.
    }
  }, [syncToken, t]);

  // Native setup + listeners. Intentionally mounted once for the app lifetime.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    let responseSub: Notifications.EventSubscription | null = null;
    let tokenSub: Notifications.EventSubscription | null = null;

    void (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#E07A2E',
          sound: 'default',
        });
      }

      responseSub = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          openNotificationData(response.notification.request.content.data);
        },
      );

      const last = await Notifications.getLastNotificationResponseAsync();
      if (last) {
        openNotificationData(last.notification.request.content.data);
      }

      tokenSub = Notifications.addPushTokenListener((token) => {
        if (token.type !== 'android' && token.type !== 'ios') return;
        const value = String(token.data ?? '');
        if (!value) return;
        setCurrentPushToken(value);
        const uid = userIdRef.current;
        if (uid) {
          void api.savePushToken(uid, value, token.type).catch(() => {});
        }
      });
    })().catch(() => {});

    return () => {
      responseSub?.remove();
      tokenSub?.remove();
    };
  }, []);

  // Ask once the listener knows there is a signed-in user, then re-sync on
  // every sign-in (including account switches on the same device).
  useEffect(() => {
    if (!userId) return;
    void ensurePermission();
  }, [ensurePermission, userId]);

  // Keep the module-level token available for logout cleanup even when the
  // user has already granted permission before this session started.
  useEffect(() => {
    const platform = currentPushPlatform();
    if (!platform) return;
    void Notifications.getDevicePushTokenAsync()
      .then((token) => {
        if (token.type === 'android' || token.type === 'ios') {
          setCurrentPushToken(String(token.data ?? '') || null);
        }
      })
      .catch(() => {});
  }, []);

  return <>{children}</>;
}
