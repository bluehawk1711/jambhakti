import { useAuthStore } from '@/lib/store/useAuthStore';
import { api } from '@/lib/api/apiMethods';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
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
import { BackButton } from '@/components/ui/back-button';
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
import { SPACING } from '@/theme/globals';
import { Mail, Lock, Eye, EyeOff, User, UserPlus } from 'lucide-react-native';

const STRENGTH_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#16a34a'] as const;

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
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedForeground = useColor('mutedForeground');

  const strength = useMemo(() => passwordStrength(password), [password]);

  const handleRegister = async () => {
    const nextErrors: typeof errors = {};
    const nameError = validateName(name);
    const emailError = validateEmail(email);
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
      const result = await api.register(name.trim(), email, password);
      if (String(result.success) === '1' && result.user_id) {
        register(
          {
            id: String(result.user_id),
            name: result.name || name.trim(),
            email: result.email || email,
          },
          String(result.user_id)
        );
        router.replace('/(tabs)/(home)');
      } else {
        toast.error(t('auth.register'), result.msg || 'Registration failed');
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
          <UserPlus size={40} color={primaryForeground} />
        </View>
      </View>

      <Text style={[styles.title, { color: foreground }]}>{t('auth.signUp')}</Text>

      <View style={styles.form}>
        <Input
          label={t('auth.fullName')}
          icon={User}
          placeholder="Your full name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
          }}
          autoCapitalize="words"
          autoComplete="name"
          error={errors.name}
          returnKeyType="next"
        />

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
          placeholder={`Min ${MIN_PASSWORD_LENGTH} characters`}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
          }}
          secureTextEntry={!showPassword}
          autoComplete="password-new"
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
          onSubmitEditing={handleRegister}
        />

        {password.length > 0 && (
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

      <Button
        size="lg"
        onPress={handleRegister}
        disabled={isLoading}
        loading={isLoading}
        style={{ marginBottom: 24 }}
      >
        {t('auth.signUp')}
      </Button>

      <View style={styles.signInContainer}>
        <Text style={[styles.signInText, { color: mutedForeground }]}>{t('auth.haveAccount')} </Text>
        <TouchableOpacity
          onPress={() => router.push('/auth/login')}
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
    marginBottom: 32,
  },
  form: {
    gap: 16,
    marginBottom: 24,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 4,
    marginTop: -4,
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
    fontWeight: '600',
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
});
