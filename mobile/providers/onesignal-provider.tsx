import React, { useCallback, useEffect, useRef } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { LogLevel, OneSignal } from 'react-native-onesignal';
import { ONESIGNAL_CONFIG } from '@/lib/api/apiConfig';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import { api } from '@/lib/api/apiMethods';
import { useTranslation } from '@/lib/i18n';

/** Platform value the backend's `save_push_token` accepts. */
const PLATFORM: 'android' | 'ios' = Platform.OS === 'ios' ? 'ios' : 'android';

/**
 * Owns the entire push lifecycle: SDK init, the push-subscription
 * verification dialog, the external user id, token upload/refresh on the
 * server, sign-out, and notification taps.
 *
 * Follows the official OneSignal Expo guide:
 *  - permission is NEVER requested at init — only from the verification
 *    dialog's "Got it" button (the single sanctioned prompt),
 *  - a real subscription id is server-assigned (non-empty, not "local-"),
 *  - the dialog is shown exactly once (module-level guard).
 *
 * Centralised here so no screen has to know about OneSignal.
 */

/** Shown-once guard — survives re-renders for the app session. */
let integrationDialogShown = false;

/** A real, server-assigned subscription ID is non-empty and not the local- placeholder. */
function isRegistered(subscriptionId: string | null | undefined): boolean {
  return !!subscriptionId && !subscriptionId.startsWith('local-');
}

export function OneSignalProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.userId);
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

  /**
   * Permission rationale — the ONE place push permission is requested.
   * Previously this showed OneSignal's developer copy ("Your SDK integration
   * is complete!") to end users; it now explains the benefit and is
   * localizable.
   */
  const showPermissionPrompt = useCallback(() => {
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
            OneSignal.Notifications.requestPermission(true);
          },
        },
      ],
    );
  }, [t]);

  const maybeShowPermissionPrompt = useCallback(
    (subscriptionId: string | null | undefined) => {
      if (isRegistered(subscriptionId) && !integrationDialogShown) {
        integrationDialogShown = true;
        showPermissionPrompt();
      }
    },
    [showPermissionPrompt],
  );

  // Latest-callback refs so the init effect does NOT depend on their identity.
  // Previously the effect listed maybeShowPermissionPrompt (which chains to `t`)
  // in its deps: a language toggle re-ran the effect, React fired its cleanup
  // (removing the subscription + click listeners), then the `initialized` guard
  // returned early WITHOUT re-adding them — so after switching language, push
  // taps stopped opening deep links and token refreshes stopped uploading.
  const maybeShowRef = useRef(maybeShowPermissionPrompt);
  const syncTokenRef = useRef(syncToken);
  useEffect(() => { maybeShowRef.current = maybeShowPermissionPrompt; }, [maybeShowPermissionPrompt]);
  useEffect(() => { syncTokenRef.current = syncToken; }, [syncToken]);

  /** Removes the OneSignal listeners; set once, called only on unmount. */
  const teardownRef = useRef<(() => void) | null>(null);

  const appId = remoteAppId || ONESIGNAL_CONFIG.appId;

  // Initialise once, as soon as an app id is known (remote config wins).
  // Deliberately returns NO cleanup: the listeners must outlive every re-render
  // and every dependency change, so they are removed only by the unmount-only
  // effect below. The effect body is idempotent (the `initialized` guard), so a
  // later appId change cannot double-initialise.
  useEffect(() => {
    if (initialized.current) return;
    if (!appId) return;

    OneSignal.Debug.setLogLevel(__DEV__ ? LogLevel.Verbose : LogLevel.None);
    OneSignal.initialize(appId);
    initialized.current = true;

    // Push subscription verification (official guide): observe changes AND
    // evaluate the current id — it may already be server-assigned before
    // this observer attaches. Listeners read the latest callbacks via refs.
    const subscriptionListener = (event: {
      current: { id?: string | null };
    }) => {
      maybeShowRef.current(event.current.id);
      void syncTokenRef.current();
    };
    OneSignal.User.pushSubscription.addEventListener('change', subscriptionListener);
    void OneSignal.User.pushSubscription
      .getIdAsync()
      .then((id) => maybeShowRef.current(id));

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

    teardownRef.current = () => {
      OneSignal.User.pushSubscription.removeEventListener('change', subscriptionListener);
      OneSignal.Notifications.removeEventListener('click', clickListener);
    };
  }, [appId]);

  // Remove the listeners only when the provider itself unmounts.
  useEffect(() => () => { teardownRef.current?.(); }, []);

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
