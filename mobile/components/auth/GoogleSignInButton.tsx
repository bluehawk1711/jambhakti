import { GOOGLE_CONFIG, isGoogleSignInConfigured } from '@/lib/api/apiConfig';
import { api } from '@/lib/api/apiMethods';
import { adoptCacheForUser } from '@/lib/api/appCache';
import { takePendingSongId } from '@/lib/pendingDeepLink';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n';
import { router, type Href } from 'expo-router';
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

/* Google's fixed brand colours — intentionally not theme tokens. */
const GOOGLE_TEXT = '#1F1F1F';
const GOOGLE_BORDER = '#747775';

/**
 * Official four-colour "G" mark (18dp), drawn as paths so no bitmap asset is
 * needed and it stays crisp at any density. Google's branding rules keep the
 * mark in these colours on every background.
 */
function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" accessibilityElementsHidden>
      <Path
        fill="#4285F4"
        d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z"
      />
      <Path
        fill="#34A853"
        d="M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.344 0-4.3282-1.5831-5.036-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z"
      />
      <Path
        fill="#FBBC05"
        d="M3.964 10.71c-.18-.54-.2822-1.1168-.2822-1.71s.1023-1.17.2823-1.71V4.9582H.9573A8.9965 8.9965 0 0 0 0 9c0 1.4523.3477 2.8268.9573 4.0418L3.964 10.71z"
      />
      <Path
        fill="#EA4335"
        d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4632.8918 11.4259 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.964 7.29C4.6718 5.1627 6.6559 3.5795 9 3.5795z"
      />
    </Svg>
  );
}

/**
 * "Continue with Google" for the sign-in and register screens.
 *
 * Uses the native Google Sign-In SDK, so the account chooser is an in-app
 * sheet rather than a Custom Tab / external browser. The SDK hands back an
 * ID token, which is sent to `user_google_login`; the backend verifies the
 * audience, so Google users get the same session path as password users.
 *
 * Android requires an *Android* OAuth client registered for this package and
 * the build's signing SHA-1 (Google Cloud → Credentials), plus the Web client
 * id passed as `webClientId` (the token's audience). See SETUP.md §3.4.
 *
 * Renders nothing when no usable client id is configured: a button that can
 * only fail after an account prompt is worse than no button.
 */
export function GoogleSignInButton() {
  // Guard BEFORE anything touches the native module: a build without the
  // EXPO_PUBLIC_GOOGLE_* variables must never take down the sign-in screen.
  if (!isGoogleSignInConfigured()) return null;
  return <ConfiguredGoogleSignInButton />;
}

let configured = false;

function configureGoogleSignIn() {
  if (configured) return;
  GoogleSignin.configure({
    // Server client id: the ID token's audience, and the value api.php
    // verifies against GOOGLE_CLIENT_IDS.
    webClientId: GOOGLE_CONFIG.webClientId || undefined,
    // iOS identifies itself with its own client; Android uses the package +
    // signing certificate registered in Google Cloud.
    iosClientId: GOOGLE_CONFIG.iosClientId || undefined,
    offlineAccess: false,
  });
  configured = true;
}

function ConfiguredGoogleSignInButton() {
  const toast = useToast();
  const { t } = useTranslation();
  const login = useAuthStore((s) => s.login);
  const [busy, setBusy] = useState(false);

  const exchangeToken = useCallback(
    async (idToken: string) => {
      try {
        const result = await api.googleLogin(idToken);
        const sessionToken = String(result.token ?? result.auth_id ?? '');
        const userId = String(result.user_id ?? '');
        if (
          String(result.success) === '1' &&
          /^[1-9]\d*$/.test(userId) &&
          /^[0-9a-f]{64}$/.test(sessionToken)
        ) {
          login(
            {
              id: userId,
              name: result.name || '',
              email: result.email || '',
              avatarUrl: result.avatar_url || undefined,
            },
            sessionToken
          );
          adoptCacheForUser(userId);
          const pendingSongId = takePendingSongId();
          router.replace((pendingSongId ? `/song/${pendingSongId}` : '/(tabs)/(home)') as Href);
          return;
        }
        if (String(result.success) === '1') {
          toast.error(
            t('auth.googleSignInFailed'),
            'Google verified your account, but the server could not start a secure session. Please try again shortly.'
          );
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

  const handlePress = useCallback(async () => {
    if (busy) return;
    setBusy(true);

    try {
      configureGoogleSignIn();

      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }

      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response) || response.type !== 'success') {
        setBusy(false);
        return;
      }

      // `data.idToken` is null on Android unless a webClientId was configured,
      // so read the token pair explicitly and prefer getTokens().
      let idToken = response.data.idToken ?? '';
      if (!idToken) {
        const tokens = await GoogleSignin.getTokens();
        idToken = tokens.idToken;
      }
      if (!idToken) {
        setBusy(false);
        toast.error(t('auth.googleSignInFailed'), 'Google did not return an ID token.');
        return;
      }

      await exchangeToken(idToken);
    } catch (error) {
      setBusy(false);
      if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) {
        return;
      }
      const playServicesMissing =
        isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE;
      toast.error(
        t('auth.googleSignInFailed'),
        playServicesMissing
          ? 'Google Play Services is unavailable or out of date.'
          : error instanceof Error
            ? error.message
            : 'Could not open Google sign-in. Please try again.'
      );
    }
  }, [busy, exchangeToken, t, toast]);

  const label = t('auth.continueWithGoogle');

  return (
    <Pressable
      onPress={handlePress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      style={({ pressed }) => [
        styles.button,
        pressed && !busy ? styles.pressed : null,
        busy ? styles.disabled : null,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={GOOGLE_TEXT} />
      ) : (
        <View style={styles.content}>
          <GoogleMark />
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: GOOGLE_BORDER,
    // Google's button keeps a white surface (and dark label) in both themes.
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pressed: {
    backgroundColor: '#F2F2F2',
  },
  disabled: {
    opacity: 0.6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
    color: GOOGLE_TEXT,
  },
});
