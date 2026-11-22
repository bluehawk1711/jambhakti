import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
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
import { Eye, EyeOff, KeyRound, Lock, Mail, MailOpen } from 'lucide-react-native';
import { Image } from 'expo-image';
import { ApiUrlButton } from '@/components/ApiUrlButton';
import { FloatingInput } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { ELEVATION, GRADIENTS, RADIUS, SPACING } from '@/theme/globals';
import { EMAIL_REGEX, MIN_PASSWORD_LENGTH, validatePassword } from '@/lib/validation';

/**
 * Forgot password — two-step reset: email → code → new password.
 *
 * The backend used to REPLACE the listener's password and email it in clear
 * text. It now emails a short code (forgot_pass) that has to be presented
 * together with the new password (reset_password), so the password only ever
 * changes after the code is verified.
 *
 * Same visual language as login/register: saffron gradient hero + floating
 * card form.
 */
type Step = 'email' | 'code' | 'done';

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [codeError, setCodeError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const mutedForeground = useColor('mutedForeground');
  const primary = useColor('primary');

  const passwordEye = useMemo(
    () => (
      <TouchableOpacity
        onPress={() => setShowPassword((s) => !s)}
        hitSlop={8}
        style={styles.eyeButton}
        accessibilityRole="button"
        accessibilityLabel={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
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

  /** Step 1 — ask the backend to email a reset code. */
  const sendCode = async () => {
    const address = email.trim();
    if (!address) {
      setEmailError('Email is required');
      return;
    }
    if (!EMAIL_REGEX.test(address)) {
      setEmailError('Enter a valid email');
      return;
    }
    setEmailError(undefined);

    setIsLoading(true);
    try {
      const result = await api.forgotPassword(address);
      if (String(result.success) === '1') {
        setEmail(address);
        setStep('code');
        toast.success('Code sent', 'We emailed you an 8-character code. It expires in 30 minutes.');
      } else {
        setEmailError(result.msg || 'Could not send the reset code');
      }
    } catch (err) {
      toast.error(
        'Error',
        err instanceof Error ? err.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  /** Re-send the code (same rate limit: 3 per email per hour). */
  const resendCode = async () => {
    setIsLoading(true);
    try {
      const result = await api.forgotPassword(email);
      if (String(result.success) === '1') {
        toast.success('Code sent again', 'Use the newest code — the previous one is void.');
      } else {
        toast.error('Error', result.msg || 'Could not send the reset code');
      }
    } catch (err) {
      toast.error(
        'Error',
        err instanceof Error ? err.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  /** Step 2 — present the code and set the new password. */
  const submitReset = async () => {
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setCodeError('Enter the code from your email');
      return;
    }
    setCodeError(undefined);

    const passwordIssue = validatePassword(password);
    if (passwordIssue) {
      setPasswordError(
        passwordIssue === 'validation.required'
          ? 'Enter a new password'
          : `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
      );
      return;
    }
    setPasswordError(undefined);

    setIsLoading(true);
    try {
      const result = await api.resetPassword(email, trimmedCode, password);
      if (String(result.success) === '1') {
        setStep('done');
        toast.success('Password updated', 'Sign in with your new password.');
      } else {
        setCodeError(result.msg || 'Invalid or expired code.');
      }
    } catch (err) {
      toast.error(
        'Error',
        err instanceof Error ? err.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 'done') {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <View
          style={[
            styles.topBar,
            { paddingTop: insets.top + SPACING.md, paddingHorizontal: SPACING.lg },
          ]}
        >
          <ApiUrlButton />
        </View>

        <View style={styles.successContainer}>
          <View
            style={[styles.successIcon, { backgroundColor: card, borderColor: primary + '40' }]}
          >
            <MailOpen size={48} color={primary} />
          </View>
          <Text style={[styles.successTitle, { color: foreground }]}>Password updated</Text>
          <Text style={[styles.successText, { color: mutedForeground }]}>
            Your new password is active.{'\n'}
            <Text style={{ fontWeight: '600', color: foreground }}>{email}</Text>
          </Text>
          <Button size="lg" onPress={() => router.back()} style={{ marginTop: 16 }}>
            Back to Sign In
          </Button>
        </View>
      </View>
    );
  }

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
          {/* No back button — the "Already have an account?" link below is
              the way out; the dev API switcher stays reachable. Guarded so a
              release build doesn't render an empty 16px bar. */}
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
          <Text style={styles.heroTitle}>
            {step === 'email' ? 'Forgot password?' : 'Enter reset code'}
          </Text>
          <Text style={styles.heroSub}>
            {step === 'email'
              ? "Enter your email and we'll send you a reset code."
              : `We emailed an 8-character code to ${email}. It expires in 30 minutes.`}
          </Text>
        </LinearGradient>

        {/* Floating card form */}
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          {step === 'email' ? (
            <>
              <FloatingInput
                icon={Mail}
                label={t('auth.email')}
                placeholder="you@example.com"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  if (emailError) setEmailError(undefined);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoFocus
                error={emailError}
                returnKeyType="send"
                onSubmitEditing={sendCode}
              />

              <Button size="lg" onPress={sendCode} disabled={isLoading} loading={isLoading}>
                {isLoading ? 'Sending...' : 'Send Reset Code'}
              </Button>
            </>
          ) : (
            <>
              <FloatingInput
                icon={KeyRound}
                label="Reset code"
                placeholder="e.g. 7KD9M2PQ"
                value={code}
                onChangeText={(v) => {
                  setCode(v.toUpperCase());
                  if (codeError) setCodeError(undefined);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                autoComplete="one-time-code"
                error={codeError}
                returnKeyType="next"
              />

              <FloatingInput
                icon={Lock}
                label={t('auth.password')}
                placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (passwordError) setPasswordError(undefined);
                }}
                secureTextEntry={!showPassword}
                autoComplete="password-new"
                error={passwordError}
                rightComponent={passwordEye}
                returnKeyType="done"
                onSubmitEditing={submitReset}
              />

              <Button size="lg" onPress={submitReset} disabled={isLoading} loading={isLoading}>
                {isLoading ? 'Updating...' : 'Reset Password'}
              </Button>

              <View style={styles.secondaryRow}>
                <TouchableOpacity
                  onPress={resendCode}
                  disabled={isLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Send the code again"
                >
                  <Text style={[styles.secondaryLink, { color: primary }]}>Send code again</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setStep('email');
                    setCode('');
                    setPassword('');
                    setCodeError(undefined);
                    setPasswordError(undefined);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Use a different email"
                >
                  <Text style={[styles.secondaryLink, { color: mutedForeground }]}>
                    Change email
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        <View style={styles.signInContainer}>
          <Text style={[styles.signInText, { color: mutedForeground }]}>
            {t('auth.haveAccount')}{' '}
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('auth.signIn')}
          >
            <Text style={[styles.signInLink, { color: primary }]}>{t('auth.signIn')}</Text>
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
    marginTop: SPACING.lg,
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
    padding: 4,
  },
  secondaryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
    flexWrap: 'wrap',
  },
  secondaryLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 80,
    paddingHorizontal: SPACING.lg,
  },
  successIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  successText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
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
