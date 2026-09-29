import { useAuthStore } from '@/lib/store/useAuthStore';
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
import { ApiUrlButton } from '@/components/ApiUrlButton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import {
  validateEmail,
  validatePassword,
  translateError,
} from '@/lib/validation';
import { Mail, Lock, Eye, EyeOff, User } from 'lucide-react-native';
import { BackButton } from '@/components/ui/back-button';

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
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedForeground = useColor('mutedForeground');

  const handleLogin = async () => {
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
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
      const result = await api.login(email, password);
      if (String(result.success) === '1' && result.user_id) {
        login(
          {
            id: String(result.user_id),
            name: result.name || '',
            email: result.email || email,
          },
          String(result.user_id)
        );
        router.replace('/(tabs)/(home)');
      } else {
        toast.error(t('auth.login'), result.msg || 'Invalid credentials');
      }
    } catch (error) {
      toast.error(
        t('common.error'),
        error instanceof Error ? error.message : 'Network error. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.topBar, { marginTop: insets.top + 16 }]}>
        <BackButton onPress={() => router.back()} accessibilityLabel={t('common.back')} />
        <ApiUrlButton />
      </View>

      <View style={styles.iconContainer}>
        <View style={[styles.iconCircle, { backgroundColor: primary, shadowColor: primary }]}>
          <User size={40} color={primaryForeground} />
        </View>
      </View>

      <Text style={[styles.title, { color: foreground }]}>{t('auth.signIn')}</Text>

      <View style={styles.form}>
        <Input
          label={t('auth.email')}
          icon={Mail}
          placeholder="you@example.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email}
          returnKeyType="next"
        />

        <Input
          label={t('auth.password')}
          icon={Lock}
          placeholder="••••••••"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
          }}
          secureTextEntry={!showPassword}
          autoComplete="password"
          error={errors.password}
          rightComponent={
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? t('auth.hidePassword') : t('auth.showPassword')
              }
            >
              {showPassword ? <EyeOff size={18} color={mutedForeground} /> : <Eye size={18} color={mutedForeground} />}
            </TouchableOpacity>
          }
          returnKeyType="done"
          onSubmitEditing={handleLogin}
        />

        <TouchableOpacity
          onPress={() => router.push('/auth/forgot-password')}
          style={styles.forgotPassword}
          accessibilityRole="button"
          accessibilityLabel={t('auth.forgot')}
        >
          <Text style={[styles.forgotPasswordText, { color: primary }]}>{t('auth.forgot')}</Text>
        </TouchableOpacity>
      </View>

      <Button
        size="lg"
        onPress={handleLogin}
        disabled={isLoading}
        loading={isLoading}
        style={{ marginBottom: 24 }}
      >
        {t('auth.signIn')}
      </Button>

      <View style={styles.signUpContainer}>
        <Text style={[styles.signUpText, { color: mutedForeground }]}>{t('auth.noAccount')} </Text>
        <TouchableOpacity
          onPress={() => router.push('/auth/register')}
          accessibilityRole="button"
          accessibilityLabel={t('auth.signUp')}
        >
          <Text style={[styles.signUpLink, { color: primary }]}>{t('auth.signUp')}</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    marginBottom: 40,
  },
  form: {
    gap: 16,
    marginBottom: 16,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 8,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '500',
  },
  signUpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signUpText: {
    fontSize: 14,
  },
  signUpLink: {
    fontSize: 14,
    fontWeight: '600',
  },
});
