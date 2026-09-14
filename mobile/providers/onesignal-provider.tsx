import React, { useEffect, useRef } from 'react';
import { OneSignal } from 'react-native-onesignal';
import { ONESIGNAL_CONFIG } from '@/lib/api/apiConfig';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useConfigStore } from '@/lib/store/slices/configSlice';

export function OneSignalProvider({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId);
  const configLoaded = useConfigStore((s) => s.isLoaded);
  const remoteAppId = useConfigStore((s) => s.oneSignalAppId);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;

    // Use remote App ID if available, otherwise fall back to build-time
    const appId = remoteAppId || ONESIGNAL_CONFIG.appId;
    if (!appId) return;

    OneSignal.initialize(appId);
    OneSignal.Notifications.requestPermission(true);
    initialized.current = true;
  }, [configLoaded, remoteAppId]);

  useEffect(() => {
    if (userId && initialized.current) {
      OneSignal.login(userId);
    }
  }, [userId]);

  return <>{children}</>;
}
