import { ScreenHeader } from '@/components/ScreenHeader';
import { useColor } from '@/hooks/useColor';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { api } from '@/lib/api/apiMethods';
import { useToast } from '@/components/ui/toast';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '@/lib/i18n';
import { FloatingInput } from '@/components/ui/input';
import { Image } from 'expo-image';
import {
  MIN_PASSWORD_LENGTH,
  translateError,
} from '@/lib/validation';
import { User, Mail, Phone, Lock, CircleCheck } from 'lucide-react-native';

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useTranslation();
  const { user, setUser, login: signIn, logout } = useAuthStore();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const background = useColor('background');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const muted = useColor('mutedForeground');

  const handleSave = async () => {
    const userId = user?.id;
    if (!userId) return;
    if (!name.trim()) {
      setNameError(t('validation.required'));
      toast.error(t('edit.missingInfo'), t('edit.missingInfoMsg'));
      return;
    }
    if (!email.trim()) {
      setEmailError(t('validation.required'));
      toast.error(t('edit.missingInfo'), t('edit.missingInfoMsg'));
      return;
    }
    // Password is optional: empty keeps the current one.
    const passwordToSave = newPassword.trim();
    if (
      passwordToSave &&
      (passwordToSave.length < MIN_PASSWORD_LENGTH || passwordToSave.length > 200)
    ) {
      setPasswordError(
        passwordToSave.length < MIN_PASSWORD_LENGTH
          ? translateError(t, `validation.passwordMin:${MIN_PASSWORD_LENGTH}`)
          : 'Password must be no more than 200 characters.'
      );
      toast.error(t('edit.missingInfo'), t('validation.fixFields'));
      return;
    }
    setNameError(undefined);
    setEmailError(undefined);
    setPasswordError(undefined);
    setSaving(true);
    try {
      const result = await api.updateProfile(
        userId,
        name.trim(),
        email.trim(),
        phone.trim(),
        passwordToSave || undefined
      );
      if (String(result.success) === '1') {
        const updatedUser = {
          id: userId,
          name: name.trim(),
          email: email.trim(),
          // user_profile_update does not return the row; keep the photo that
          // was picked up at sign-in instead of dropping it on every save.
          avatarUrl: user?.avatarUrl,
        };
        if (passwordToSave) {
          const freshToken = String(result.token ?? result.auth_id ?? '');
          if (!/^[0-9a-f]{64}$/.test(freshToken)) {
            logout();
            toast.error(
              t('edit.failed'),
              'Your password was updated, but the secure session could not be refreshed. Sign in again with your new password.'
            );
            router.replace('/auth/login');
            return;
          }
          signIn(updatedUser, freshToken);
        } else {
          setUser(updatedUser);
        }
        if (passwordToSave) {
          toast.success(t('validation.passwordSaved'), t('validation.passwordSavedSub'));
        } else {
          toast.success(t('edit.saved'), t('edit.savedSub'));
        }
        router.back();
      } else {
        toast.error(t('edit.failed'), result.msg || t('common.error'));
      }
    } catch (e) {
      toast.error(
        t('edit.error'),
        e instanceof Error ? e.message : t('edit.errorSub')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader title={t('edit.title')} subtitle={t('edit.subtitle')} showBack />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(400)} style={styles.avatarSection}>
            <View style={[styles.avatarRing, { borderColor: primary }]}>
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={styles.avatar}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  accessibilityIgnoresInvertColors
                />
              ) : (
                <View style={[styles.avatar, { backgroundColor: `${primary}20` }]}>
                  <RNText style={[styles.avatarText, { color: primary }]}>
                    {(name || user?.name || 'U').trim().charAt(0).toUpperCase()}
                  </RNText>
                </View>
              )}
            </View>
            <RNText style={[styles.hint, { color: muted }]}>
              {user?.email || ''}
            </RNText>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(400)} style={{ gap: 14, marginBottom: 24 }}>
            <FloatingInput
              label={t('edit.name')}
              icon={User}
              value={name}
              onChangeText={(v) => {
                setName(v);
                if (nameError) setNameError(undefined);
              }}
              placeholder={t('edit.namePlaceholder')}
              error={nameError}
              returnKeyType="next"
            />
            <FloatingInput
              label={t('edit.email')}
              icon={Mail}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (emailError) setEmailError(undefined);
              }}
              placeholder={t('edit.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              error={emailError}
              returnKeyType="next"
            />
            <FloatingInput
              label={t('edit.phone')}
              icon={Phone}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('edit.phonePlaceholder')}
              keyboardType="phone-pad"
              returnKeyType="done"
            />
            <FloatingInput
              label={t('validation.newPassword')}
              sublabel={t('validation.newPasswordSub')}
              icon={Lock}
              value={newPassword}
              onChangeText={(v) => {
                setNewPassword(v);
                if (passwordError) setPasswordError(undefined);
              }}
              placeholder="••••••••"
              secureTextEntry
              autoComplete="password-new"
              error={passwordError}
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(160).duration(400)}>
            <TouchableOpacity
              style={[
                styles.saveBtn,
                { backgroundColor: primary, shadowColor: primary },
                saving && { opacity: 0.65 },
              ]}
              onPress={handleSave}
              disabled={saving}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator color={primaryForeground} />
              ) : (
                <>
                  <CircleCheck size={18} color={primaryForeground} />
                  <RNText style={[styles.saveText, { color: primaryForeground }]}>
                    {t('edit.saveChanges')}
                  </RNText>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 24 },
  avatarSection: { alignItems: 'center', marginBottom: 28 },
  avatarRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    padding: 4,
    marginBottom: 12,
  },
  avatar: {
    flex: 1,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 40, fontWeight: '800' },
  hint: { fontSize: 13 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: 27,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  saveText: { fontSize: 16, fontWeight: '700' },
});
