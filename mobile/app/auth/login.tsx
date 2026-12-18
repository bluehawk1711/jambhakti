import { useAuthStore } from '@/lib/store/useAuthStore';
import { api } from '@/lib/api/apiMethods';
import { isGoogleSignInConfigured } from '@/lib/api/apiConfig';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router, type Href } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react-native';
import { Image } from 'expo-image';
import { ApiUrlButton } from '@/components/ApiUrlButton';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { FloatingInput } from '@/components/ui/input';
import { adoptCacheForUser, warmPublicCache } from '@/lib/api/appCache';
import { takePendingSongId } from '@/lib/pendingDeepLink';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import {
  validateEmail,
  validateLoginPassword,
  translateError,
} from '@/lib/validation';
import { ELEVATION, GRADIENTS, RADIUS, SPACING, TOUCH_TARGET } from '@/theme/globals';

/**
 * Sign in — bold saffron gradient hero over a floating card form.
 * Inputs are icon-only (no label column): the placeholder + accessibilityLabel
 * carry the meaning, so the field stays wide and quiet.
 */
export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const { login } = useAuthStore();

  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const mutedForeground = useColor('mutedForeground');

  // Stable handlers + a memoized eye button: while typing, the password
  // FloatingInput's only changing prop is `value` — fresh style objects or a
  // rebuilt eye button on every keystroke can make Android's secure input
  // re-apply its input type and flash the plaintext for a frame.
  const onEmailChange = useCallback(
    (v: string) => {
      setEmail(v);
      if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
    },
    [errors.email]
  );

  const onPasswordChange = useCallback(
    (v: string) => {
      setPassword(v);
      if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
    },
    [errors.password]
  );

  const passwordEye = useMemo(
    () => (
      <TouchableOpacity
        onPress={() => setShowPassword((s) => !s)}
        hitSlop={8}
        style={styles.eyeButton}
        accessibilityRole="button"
        accessibilityLabel={
          showPassword ? t('auth.hidePassword') : t('auth.showPassword')
        }
      >
        {showPassword ? (
          <EyeOff size={18} color={mutedForeground} />
        ) : (
          <Eye size={18} color={mutedForeground} />
        )}
      </TouchableOpacity>
    ),
    [showPassword, mutedForeground, t]
  );

  // Warm the public feed (home/categories/playlists/banner songs) while the
  // user types — adopted under their user key on success so home mounts with
  // data instead of a skeleton. Dedupes: fresh entries skip the network.
  useEffect(() => {
    warmPublicCache();
  }, []);

  const handleLogin = useCallback(async () => {
    const emailError = validateEmail(email.trim());
    const passwordError = validateLoginPassword(password);
    const nextErrors: typeof errors = {};
    if (emailError) nextErrors.email = translateError(t, emailError);
    if (passwordError) nextErrors.password = translateError(t, passwordError);

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error(t('validation.checkDetails'), t('validation.fixFields'));
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.login(email.trim(), password);
      const sessionToken = String(result.token ?? result.auth_id ?? '');
      const userId = String(result.user_id ?? '');
      // An empty token means the server could not create a session (see the
      // user_auth_issue guard in api.php). Signing in without one produces a
      // silent 401-on-everything loop, so treat it as a failure.
      if (
        String(result.success) === '1' &&
        /^[1-9]\d*$/.test(userId) &&
        /^[0-9a-f]{64}$/.test(sessionToken)
      ) {
        login(
          {
            id: userId,
            name: result.name || '',
            email: result.email || email,
            avatarUrl: result.avatar_url || undefined,
          },
          // The session token, not the user id. Passing the id here used to
          // make `token` meaningless — identity rode on user_id alone.
          sessionToken
        );
        // Re-key the guest warm-up payload to this user + refresh per-user
        // fields in the background — must happen before navigating to home.
        adoptCacheForUser(userId);
        const pendingSongId = takePendingSongId();
        router.replace((pendingSongId ? `/song/${pendingSongId}` : '/(tabs)/(home)') as Href);
      } else {
        if (String(result.success) === '1') {
          toast.error(
            t('auth.login'),
            'The server could not start a secure sign-in session. Please try again shortly.'
          );
          return;
        }
        // Keep the backend's full explanation so the user knows what to fix.
        const backendMsg = result.msg ?? '';
        if (backendMsg) {
          toast.error(t('auth.login'), backendMsg);
        } else {
          toast.error(t('auth.login'), 'Invalid credentials');
        }
      }
    } catch (error) {
      toast.error(
        t('common.error'),
        error instanceof Error ? error.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [email, password, t, toast, login]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Brand gradient hero */}
        <LinearGradient
          colors={GRADIENTS.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + SPACING.md }]}
        >
          {/* Dev-only API URL switcher; the back button was removed — this is
              the entry screen and the footer link handles navigation.
              Guarded so a release build doesn't render an empty 16px bar. */}
          {__DEV__ ? (
            <View style={styles.topBar}>
              <ApiUrlButton />
            </View>
          ) : null}

          <View style={styles.heroMark}>
            <Image
              source={require('../../assets/images/icon.png')}
              style={styles.heroLogo}
              contentFit="contain"
              accessibilityLabel="Jambh Bhakti"
            />
          </View>
          <Text style={styles.heroTitle}>{t('auth.signIn')}</Text>
          <Text style={styles.heroSub}>
            {t('auth.welcomeBack', 'Welcome back — your bhajans missed you.')}
          </Text>
        </LinearGradient>

        {/* Floating card form */}
        <View
          style={[
            styles.card,
            { backgroundColor: card, borderColor: border },
          ]}
        >
          <FloatingInput
            icon={Mail}
            label={t('auth.email')}
            placeholder="you@example.com"
            accessibilityLabel={t('auth.email')}
            value={email}
            onChangeText={onEmailChange}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={errors.email}
            returnKeyType="next"
          />

          <FloatingInput
            icon={Lock}
            label={t('auth.password')}
            placeholder="••••••••"
            accessibilityLabel={t('auth.password')}
            value={password}
            onChangeText={onPasswordChange}
            secureTextEntry={!showPassword}
            autoComplete="password"
            error={errors.password}
            rightComponent={passwordEye}
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity
            onPress={() => router.push('/auth/forgot-password')}
            style={styles.forgotPassword}
            accessibilityRole="button"
            accessibilityLabel={t('auth.forgot')}
          >
            <Text style={[styles.forgotPasswordText, { color: primary }]}>
              {t('auth.forgot')}
            </Text>
          </TouchableOpacity>

          <Button size="lg" onPress={handleLogin} disabled={isLoading} loading={isLoading}>
            {t('auth.signIn')}
          </Button>

          {/* Both the divider and the button disappear with no client id —
              an "or" above nothing is just a layout bug. */}
          {isGoogleSignInConfigured() ? (
            <>
              <View style={styles.orRow}>
                <View style={[styles.orLine, { backgroundColor: border }]} />
                <Text style={[styles.orText, { color: mutedForeground }]}>
                  {t('auth.or')}
                </Text>
                <View style={[styles.orLine, { backgroundColor: border }]} />
              </View>

              <GoogleSignInButton />
            </>
          ) : null}
        </View>

        <View style={styles.signUpContainer}>
          <Text style={[styles.signUpText, { color: mutedForeground }]}>
            {t('auth.noAccount')}{' '}
          </Text>
          <TouchableOpacity
            onPress={() => router.push('/auth/register')}
            accessibilityRole="button"
            accessibilityLabel={t('auth.signUp')}
          >
            <Text style={[styles.signUpLink, { color: primary }]}>
              {t('auth.signUp')}
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: SPACING.xl,
  },
  hero: {
    paddingHorizontal: SPACING.lg,
    // Rounded bottom so the gradient reads as a hero, not a status-bar strip.
    borderBottomLeftRadius: RADIUS.xxl,
    borderBottomRightRadius: RADIUS.xxl,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: SPACING.lg,
  },
  heroMark: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.xl,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  heroLogo: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
  },
  heroSub: {
    fontSize: 15,
    lineHeight: 21,
    color: 'rgba(255,255,255,0.92)',
  },
  card: {
    marginTop: -SPACING.lg,
    marginHorizontal: SPACING.lg,
    borderRadius: RADIUS.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...ELEVATION.medium,
  },
  eyeButton: {
    width: TOUCH_TARGET - 8,
    height: TOUCH_TARGET - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  orText: {
    fontSize: 12,
    fontWeight: '600',
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    minHeight: TOUCH_TARGET - 12,
    justifyContent: 'center',
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '600',
  },
  signUpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    flexWrap: 'wrap',
  },
  signUpText: {
    fontSize: 14,
  },
  signUpLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
