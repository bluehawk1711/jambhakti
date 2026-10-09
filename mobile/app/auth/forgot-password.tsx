import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import React, { useState } from 'react';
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
import { Mail, MailOpen } from 'lucide-react-native';
import { Image } from 'expo-image';
import { ApiUrlButton } from '@/components/ApiUrlButton';
import { FloatingInput } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CreditLine } from '@/components/CreditLine';
import { useToast } from '@/components/ui/toast';
import { ELEVATION, GRADIENTS, RADIUS, SPACING } from '@/theme/globals';

/**
 * Forgot password — same visual language as login/register: saffron gradient
 * hero + floating card form, icon-only email input.
 */
export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const mutedForeground = useColor('mutedForeground');
  const primary = useColor('primary');

  const handleResetPassword = async () => {
    if (!email) {
      setError('Email is required');
      toast.error('Email required', 'Please enter your email address.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Enter a valid email');
      return;
    }
    setError(undefined);

    setIsLoading(true);
    try {
      const result = await api.forgotPassword(email);
      if (String(result.success) === '1') {
        setSent(true);
        toast.success('Email sent', 'Check your inbox for the reset link.');
      } else {
        toast.error('Error', result.msg || 'Could not send reset email');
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

  if (sent) {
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
          <View style={[styles.successIcon, { backgroundColor: card, borderColor: primary + '40' }]}>
            <MailOpen size={48} color={primary} />
          </View>
          <Text style={[styles.successTitle, { color: foreground }]}>Check your email</Text>
          <Text style={[styles.successText, { color: mutedForeground }]}>
            We&apos;ve sent a password reset link to{'\n'}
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
              accessibilityLabel="Jambhakti"
            />
          </View>
          <Text style={styles.heroTitle}>Forgot password?</Text>
          <Text style={styles.heroSub}>
            Enter your email and we&apos;ll send you a reset link.
          </Text>
        </LinearGradient>

        {/* Floating card form */}
        <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
          <FloatingInput
            icon={Mail}
            label={t('auth.email')}
            placeholder="you@example.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (error) setError(undefined);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoFocus
            error={error}
            returnKeyType="send"
            onSubmitEditing={handleResetPassword}
          />

          <Button size="lg" onPress={handleResetPassword} disabled={isLoading} loading={isLoading}>
            {isLoading ? 'Sending...' : 'Send Reset Link'}
          </Button>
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
            <Text style={[styles.signInLink, { color: primary }]}>
              {t('auth.signIn')}
            </Text>
          </TouchableOpacity>
        </View>

        <CreditLine label={t('credit.madeBy')} style={styles.credit} />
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
  credit: {
    alignSelf: 'center',
    marginTop: SPACING.md,
  },
});
