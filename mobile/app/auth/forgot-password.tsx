import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import { useToast } from '@/components/ui/toast';
import { Mail, MailOpen, KeyRound } from 'lucide-react-native';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const mutedForeground = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');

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
        <BackButton
          style={{ marginTop: insets.top + 16 }}
          onPress={() => router.back()}
          accessibilityLabel={t('common.back')}
        />

        <View style={styles.successContainer}>
          <View style={[styles.successIcon, { backgroundColor: card, borderColor: primary + '40' }]}>
            <MailOpen size={48} color={primary} />
          </View>
          <Text style={[styles.successTitle, { color: foreground }]}>Check your email</Text>
          <Text style={[styles.successText, { color: mutedForeground }]}>
            We&apos;ve sent a password reset link to{'\n'}
            <Text style={{ fontWeight: '600', color: foreground }}>{email}</Text>
          </Text>
          <Button size="lg" onPress={() => router.replace('/auth/login')} style={{ marginTop: 16 }}>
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
      <BackButton
        style={{ marginTop: insets.top + 16 }}
        onPress={() => router.back()}
        accessibilityLabel={t('common.back')}
      />

      <View style={styles.iconContainer}>
        <View style={[styles.iconCircle, { backgroundColor: primary, shadowColor: primary }]}>
          <KeyRound size={40} color={primaryForeground} />
        </View>
      </View>

      <Text style={[styles.title, { color: foreground }]}>Forgot Password?</Text>
      <Text style={[styles.subtitle, { color: mutedForeground }]}>
        Enter your email address and we&apos;ll send you a link to reset your password.
      </Text>

      <View style={styles.form}>
        <Input
          label="Email"
          icon={Mail}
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
        />
      </View>

      <Button size="lg" onPress={handleResetPassword} disabled={isLoading} loading={isLoading} style={{ marginBottom: 24 }}>
        {isLoading ? 'Sending...' : 'Send Reset Link'}
      </Button>

      <View style={styles.signInContainer}>
        <Text style={[styles.signInText, { color: mutedForeground }]}>{t('auth.haveAccount')} </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('auth.signIn')}
        >
          <Text style={[styles.signInLink, { color: primary }]}>{t('auth.signIn')}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  iconContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 32,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 40,
    paddingHorizontal: 16,
  },
  form: {
    marginBottom: 24,
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInText: {
    fontSize: 14,
  },
  signInLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 80,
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
});
