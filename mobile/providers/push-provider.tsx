import React, { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { setCurrentPushToken } from '@/lib/push/token';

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

function openNotificationData(data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const url = (data as { url?: unknown }).url;
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    void Linking.openURL(url).catch(() => {});
  }
}

function hasPermission(permission: Notifications.NotificationPermissionsStatus): boolean {
  return permission.granted ||
    permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/** Native FCM/APNs registration, owned by the current authenticated session. */
export function PushProvider({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId);
  const sessionToken = useAuthStore((s) => s.token);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => openNotificationData(response.notification.request.content.data),
    );
    void Notifications.getLastNotificationResponseAsync()
      .then((last) => {
        if (last) openNotificationData(last.notification.request.content.data);
      })
      .catch(() => {});
    return () => responseSub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || !Device.isDevice || !userId || !sessionToken) return;

    let disposed = false;
    let syncing = false;
    let setupReady = false;
    let syncRequested = false;
    let attempts = 0;
    let nativeToken: Notifications.DevicePushToken | null = null;
    let savedToken: string | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const isCurrentSession = () => {
      const auth = useAuthStore.getState();
      return !disposed && auth.userId === userId && auth.token === sessionToken;
    };

    // Android 13 requires a channel before permission requests/token acquisition.
    const channelReady = Platform.OS === 'android'
      ? Notifications.setNotificationChannelAsync('default', {
          name: 'Bhajan updates',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          sound: 'default',
        })
      : Promise.resolve();

    async function syncToken(): Promise<void> {
      if (!isCurrentSession()) return;
      if (!setupReady || syncing) {
        syncRequested = true;
        return;
      }
      syncRequested = false;
      syncing = true;
      clearTimeout(retryTimer);
      let completedValue: string | null = null;
      try {
        await channelReady;
        const permission = await Notifications.getPermissionsAsync();
        if (!hasPermission(permission) || !isCurrentSession()) return;
        // The listener supplies its token directly: fetching inside that
        // listener can trigger another native token event indefinitely.
        const token = nativeToken ?? await Notifications.getDevicePushTokenAsync();
        if (token.type !== 'android' && token.type !== 'ios') return;
        const value = String(token.data ?? '');
        if (!value || !isCurrentSession()) return;
        setCurrentPushToken(value);
        if (value === savedToken) return;
        await api.savePushToken(userId!, value, token.type);
        if (!isCurrentSession()) return;
        savedToken = value;
        completedValue = value;
        attempts = 0;
      } catch (error) {
        if (__DEV__) console.warn('Notification registration failed:', error instanceof Error ? error.message : 'Unknown error');
        if (isCurrentSession() && attempts < 5) {
          retryTimer = setTimeout(() => void syncToken(), Math.min(2000 * 2 ** attempts++, 60000));
        }
      } finally {
        syncing = false;
        if (isCurrentSession() && (syncRequested ||
          (completedValue && nativeToken && String(nativeToken.data) !== completedValue))) {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => void syncToken(), 0);
        }
      }
    }

    const tokenSub = Notifications.addPushTokenListener((token) => {
      nativeToken = token;
      void syncToken();
    });
    const retryRegistration = () => {
      attempts = 0;
      savedToken = null;
      void syncToken();
    };
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retryRegistration();
    });
    const unsubscribeNetwork = NetInfo.addEventListener((network) => {
      if (network.isConnected && network.isInternetReachable !== false) retryRegistration();
    });

    void (async () => {
      try {
        await channelReady;
        const permission = await Notifications.getPermissionsAsync();
        if (!isCurrentSession()) return;
        if (!hasPermission(permission) && permission.status === 'undetermined') {
          await Notifications.requestPermissionsAsync({
            ios: { allowAlert: true, allowBadge: false, allowSound: true },
          });
        }
      } catch (error) {
        if (__DEV__) console.warn('Notification permission setup failed:', error instanceof Error ? error.message : 'Unknown error');
      }
      setupReady = true;
      await syncToken();
    })();

    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      tokenSub.remove();
      appStateSub.remove();
      unsubscribeNetwork();
    };
  }, [userId, sessionToken]);

  return <>{children}</>;
}
