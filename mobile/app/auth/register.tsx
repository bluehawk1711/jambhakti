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
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react-native';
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
  validatePassword,
  validateName,
  translateError,
  passwordStrength,
  STRENGTH_LABEL_KEYS,
  MIN_PASSWORD_LENGTH,
} from '@/lib/validation';
import { withOpacity } from '@/theme/colors';
import { ELEVATION, GRADIENTS, RADIUS, SPACING, TOUCH_TARGET } from '@/theme/globals';

const STRENGTH_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#16a34a'] as const;

/**
 * Create account — mirrors the login layout: saffron gradient hero over a
 * floating card form with icon-only inputs (placeholder + a11y label carry
 * the field meaning; no label column).
 */
export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const { register } = useAuthStore();

  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const mutedForeground = useColor('mutedForeground');

  const strength = useMemo(() => passwordStrength(password), [password]);

  // Stable handlers + a memoized eye button: while typing, the password
  // FloatingInput's only changing prop is `value` — fresh style objects or a
  // rebuilt eye button on every keystroke can make Android's secure input
  // re-apply its input type and flash the plaintext for a frame.
  const onNameChange = useCallback(
    (v: string) => {
      setName(v);
      if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
    },
    [errors.name]
  );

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

  // Same warm-up as login: fetch the public feed while the form is filled in
  // so the first home render after auto-login has data (see appCache.ts).
  useEffect(() => {
    warmPublicCache();
  }, []);

  const handleRegister = useCallback(async () => {
    const nextErrors: typeof errors = {};
    const nameError = validateName(name);
    const emailError = validateEmail(email.trim());
    const passwordError = validatePassword(password);
    if (nameError) nextErrors.name = translateError(t, nameError);
    if (emailError) nextErrors.email = translateError(t, emailError);
    if (passwordError) nextErrors.password = translateError(t, passwordError);

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.error(t('validation.checkDetails'), t('validation.fixFields'));
      return;
    }

    setIsLoading(true);
    try {
      const result = await api.register(name.trim(), email.trim(), password);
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
        register(
          {
            id: userId,
            name: result.name || name.trim(),
            email: result.email || email.trim(),
            avatarUrl: result.avatar_url || undefined,
          },
          // The session token, not the user id (see login.tsx).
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
            t('auth.register'),
            'Your account was created, but the server could not start a secure session. Please sign in.'
          );
          return;
        }
        // Show the backend's specific error message (e.g. "email already exists")
        // instead of a generic fallback so the user knows what to fix.
        const backendMsg = result.msg ?? '';
        if (backendMsg) {
          toast.error(t('auth.register'), backendMsg);
        } else {
          toast.error(t('auth.register'), 'Registration failed');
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
  }, [name, email, password, t, toast, register]);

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
          {/* Dev-only API URL switcher; no back button — the footer link is
              the way back to Sign in. Guarded so a release build doesn't
              render an empty 16px bar. */}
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
          <Text style={styles.heroTitle}>{t('auth.signUp')}</Text>
          <Text style={styles.heroSub}>
            {t('auth.joinSub', 'Create an account to save favourites and playlists.')}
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
            icon={User}
            label={t('auth.fullName')}
            placeholder="Your full name"
            accessibilityLabel={t('auth.fullName')}
            value={name}
            onChangeText={onNameChange}
            autoCapitalize="words"
            autoComplete="name"
            error={errors.name}
            returnKeyType="next"
          />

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

          <View>
            <FloatingInput
              icon={Lock}
              label={t('auth.password')}
              placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
              accessibilityLabel={t('auth.password')}
              value={password}
              onChangeText={onPasswordChange}
              secureTextEntry={!showPassword}
              autoComplete="password-new"
              error={errors.password}
              rightComponent={passwordEye}
              returnKeyType="done"
              onSubmitEditing={handleRegister}
            />

            {password.length > 0 && !errors.password && (
              <View style={styles.strengthRow}>
                <View style={styles.strengthBars}>
                  {[0, 1, 2, 3].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.strengthBar,
                        {
                          backgroundColor:
                            i <= strength
                              ? STRENGTH_COLORS[strength]
                              : withOpacity(mutedForeground, 0.25),
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.strengthLabel, { color: STRENGTH_COLORS[strength] }]}>
                  {t(STRENGTH_LABEL_KEYS[strength])}
                </Text>
              </View>
            )}
          </View>

          <Button size="lg" onPress={handleRegister} disabled={isLoading} loading={isLoading}>
            {t('auth.signUp')}
          </Button>

          {/* Same account path as email sign-up — Google proves the address.
              Hidden together with its divider when no client id is set. */}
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

        <View style={styles.signInContainer}>
          <Text style={[styles.signInText, { color: mutedForeground }]}>
            {t('auth.haveAccount')}{' '}
          </Text>
          <TouchableOpacity
            // replace, not push: with no back button a push would stack a
            // second Sign-in screen on top of this one.
            onPress={() => router.replace('/auth/login')}
            accessibilityRole="button"
            accessibilityLabel={t('auth.signIn')}
          >
            <Text style={[styles.signInLink, { color: primary }]}>
              {t('auth.signIn')}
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
  eyeButton: {
    width: TOUCH_TARGET - 8,
    height: TOUCH_TARGET - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 4,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  strengthBars: {
    flexDirection: 'row',
    gap: 4,
    flex: 1,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    flexWrap: 'wrap',
  },
  signInText: {
    fontSize: 14,
  },
  signInLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
