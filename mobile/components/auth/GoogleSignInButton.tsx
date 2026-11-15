import { GOOGLE_CONFIG, isGoogleSignInConfigured } from '@/lib/api/apiConfig';
import { api } from '@/lib/api/apiMethods';
import { adoptCacheForUser } from '@/lib/api/appCache';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import { useIdTokenAuthRequest } from 'expo-auth-session/providers/google';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

/** BNA/Google blue; the rest of the button stays on theme. */
const GOOGLE_BLUE = '#4285F4';

/**
 * "Continue with Google" for the sign-in and register screens.
 *
 * Google's account chooser runs in an in-app browser (expo-auth-session) and
 * hands back a signed ID token. The token — never the email — goes to
 * `user_google_login`, which verifies it server-side and returns a normal app
 * session, so Google users land on the same store/navigation path as password
 * users.
 *
 * Renders nothing when no OAuth client id is configured: a button that can
 * only fail after the account chooser is worse than no button.
 */
export function GoogleSignInButton() {
  // Guard BEFORE the OAuth hook runs: a build without the EXPO_PUBLIC_GOOGLE_*
  // variables must never take down the sign-in screen, so the requested
  // client ids are checked outside the component that owns the hook.
  if (!isGoogleSignInConfigured()) return null;
  return <ConfiguredGoogleSignInButton />;
}

function ConfiguredGoogleSignInButton() {
  const toast = useToast();
  const { t } = useTranslation();
  const textColor = useColor('text');
  const login = useAuthStore((s) => s.login);
  const [busy, setBusy] = useState(false);
  // The response object survives re-renders; without a guard, StrictMode (or
  // any later state change) would replay the same token and mint a second
  // session for one tap.
  const handledRef = useRef<string | null>(null);

  const [request, response, promptAsync] = useIdTokenAuthRequest({
    clientId: GOOGLE_CONFIG.webClientId || undefined,
    webClientId: GOOGLE_CONFIG.webClientId || undefined,
    iosClientId: GOOGLE_CONFIG.iosClientId || undefined,
    androidClientId: GOOGLE_CONFIG.androidClientId || undefined,
    selectAccount: true,
  });

  const exchangeToken = useCallback(
    async (idToken: string) => {
      try {
        const result = await api.googleLogin(idToken);
        const sessionToken = String(result.token ?? result.auth_id ?? '');
        if (String(result.success) === '1' && result.user_id && sessionToken) {
          login(
            {
              id: String(result.user_id),
              name: result.name || '',
              email: result.email || '',
            },
            sessionToken
          );
          adoptCacheForUser(String(result.user_id));
          router.replace('/(tabs)/(home)');
          return;
        }
        toast.error(
          t('auth.googleSignInFailed'),
          result.msg || 'Google sign-in failed. Please try again.'
        );
      } catch (error) {
        toast.error(
          t('auth.googleSignInFailed'),
          error instanceof Error ? error.message : 'Network error. Please try again.'
        );
      } finally {
        setBusy(false);
      }
    },
    [login, t, toast]
  );

  useEffect(() => {
    if (!response) return;

    if (response.type === 'error') {
      setBusy(false);
      toast.error(
        t('auth.googleSignInFailed'),
        response.error?.message || 'Google sign-in failed. Please try again.'
      );
      return;
    }
    if (response.type !== 'success') {
      // "cancel" / "dismiss" — the listener closed Google's sheet.
      setBusy(false);
      return;
    }

    const idToken = response.params?.id_token ?? response.authentication?.idToken ?? '';
    if (!idToken) {
      setBusy(false);
      toast.error(t('auth.googleSignInFailed'), 'Google did not return an ID token.');
      return;
    }
    if (handledRef.current === idToken) return;
    handledRef.current = idToken;
    void exchangeToken(idToken);
  }, [response, exchangeToken, t, toast]);

  const handlePress = useCallback(() => {
    if (busy) return;
    setBusy(true);
    void promptAsync().catch(() => {
      setBusy(false);
      toast.error(
        t('auth.googleSignInFailed'),
        'Could not open Google sign-in. Please try again.'
      );
    });
  }, [busy, promptAsync, t, toast]);

  const label = t('auth.continueWithGoogle');

  return (
    <Button
      variant="outline"
      size="lg"
      onPress={handlePress}
      disabled={!request || busy}
      loading={busy}
      accessibilityLabel={label}
    >
      <View style={styles.content}>
        <Text style={styles.mark}>G</Text>
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
      </View>
    </Button>
  );
}

const styles = StyleSheet.create({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mark: {
    fontSize: 18,
    fontWeight: '800',
    color: GOOGLE_BLUE,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
});
