import React, { useCallback, useEffect, useRef } from 'react';
import { Linking, Platform } from 'react-native';
import { OneSignal } from 'react-native-onesignal';
import { ONESIGNAL_CONFIG } from '@/lib/api/apiConfig';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import { api } from '@/lib/api/apiMethods';

/** Platform value the backend's `save_push_token` accepts. */
const PLATFORM: 'android' | 'ios' = Platform.OS === 'ios' ? 'ios' : 'android';

/**
 * Owns the entire push lifecycle: SDK init, permission, the external user id,
 * token upload/refresh on the server, sign-out, and notification taps.
 *
 * Centralised here so no screen has to know about OneSignal.
 */
export function OneSignalProvider({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId);
  const configLoaded = useConfigStore((s) => s.isLoaded);
  const remoteAppId = useConfigStore((s) => s.oneSignalAppId);

  const initialized = useRef(false);
  /** Latest external user id, so listeners never close over a stale value. */
  const userIdRef = useRef<string | null>(userId);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  /** Upload the current OneSignal subscription id for the signed-in user. */
  const syncToken = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    try {
      const playerId = await OneSignal.User.pushSubscription.getIdAsync();
      if (!playerId) return;
      await api.savePushToken(uid, playerId, PLATFORM);
    } catch {
      // Network/backend hiccup — the change listener will retry on next event.
    }
  }, []);

  // Initialise once, as soon as an app id is known (remote config wins).
  useEffect(() => {
    if (initialized.current) return;
    const appId = remoteAppId || ONESIGNAL_CONFIG.appId;
    if (!appId) return;

    OneSignal.initialize(appId);
    OneSignal.Notifications.requestPermission(true);
    initialized.current = true;

    // Token refresh: OneSignal can rotate the subscription id at any time.
    const subscriptionListener = () => {
      void syncToken();
    };
    OneSignal.User.pushSubscription.addEventListener('change', subscriptionListener);

    // Notification taps: an absolute URL in `additionalData.url` is opened.
    const clickListener = (event: { notification: { additionalData?: unknown } }) => {
      const data = event.notification.additionalData;
      if (!data || typeof data !== 'object') return;
      const url = (data as { url?: unknown }).url;
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        void Linking.openURL(url).catch(() => {});
      }
    };
    OneSignal.Notifications.addEventListener('click', clickListener);

    return () => {
      OneSignal.User.pushSubscription.removeEventListener('change', subscriptionListener);
      OneSignal.Notifications.removeEventListener('click', clickListener);
    };
  }, [configLoaded, remoteAppId, syncToken]);

  // Identify the user with OneSignal on sign-in, and clean up on sign-out.
  useEffect(() => {
    if (!initialized.current) return;

    if (userId) {
      OneSignal.login(userId);
      void syncToken();
    } else {
      OneSignal.logout();
    }
  }, [userId, syncToken]);

  return <>{children}</>;
}
