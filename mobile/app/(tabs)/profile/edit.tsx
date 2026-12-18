import { ScreenHeader } from '@/components/ScreenHeader';
import { useColor } from '@/hooks/useColor';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { api } from '@/lib/api/apiMethods';
import { useToast } from '@/components/ui/toast';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  validateEmail,
} from '@/lib/validation';
import { User, Mail, Phone, Lock, CircleCheck } from 'lucide-react-native';
import { ErrorState } from '@/components/ui/skeleton';
import { createProfileChanges, type ProfileFields } from '@/lib/profile/profileUpdates';
import { saveProfileChanges } from '@/lib/profile/saveProfile';
import type { ApiUser } from '@/types/api';

export default function EditProfileScreen() {
  const userId = useAuthStore((state) => state.userId);
  const { t } = useTranslation();
  const background = useColor('background');
  const primary = useColor('primary');
  const profile = useQuery({
    queryKey: ['profileEdit', userId],
    queryFn: () => {
      if (!userId || useAuthStore.getState().userId !== userId) throw new Error('Your profile session has changed.');
      return api.getProfile(userId);
    },
    enabled: !!userId,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (!userId || profile.isPending || profile.isFetching || profile.error || !profile.data) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <ScreenHeader title={t('edit.title')} subtitle={t('edit.subtitle')} showBack />
        {userId && (profile.isPending || profile.isFetching) ? <ActivityIndicator style={styles.loading} color={primary} /> : (
          <ErrorState message={profile.error?.message ?? 'Sign in to edit your profile.'}
            onRetry={() => { if (userId) void profile.refetch(); else router.replace('/auth/login'); }} retryLabel={t('common.retry')} />
        )}
      </View>
    );
  }
  return <EditProfileForm key={userId} profile={profile.data} />;
}

function EditProfileForm({ profile }: { profile: ApiUser }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const userId = user?.id;

  const [initial] = useState<ProfileFields>(() => ({ name: profile.name, email: profile.email, phone: profile.phone ?? '' }));
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const savingRef = useRef(false);
  const mounted = useRef(true);

  const background = useColor('background');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const muted = useColor('mutedForeground');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const handleSave = async () => {
    if (!userId || !user || savingRef.current) return;
    const changes = createProfileChanges(initial, { name, email, phone }, newPassword);
    if (changes.name !== undefined && !changes.name.trim()) {
      setNameError(t('validation.required'));
      toast.error(t('edit.missingInfo'), t('edit.missingInfoMsg'));
      return;
    }
    // Profile updates are partial. Validate email only when the user changed
    // it; an unchanged Google-provided or legacy email must not block saving
    // another field such as the phone number.
    if (changes.email !== undefined) {
      const invalidEmail = validateEmail(changes.email);
      if (invalidEmail) {
        setEmailError(translateError(t, invalidEmail));
        toast.error(t('edit.missingInfo'), t('edit.missingInfoMsg'));
        return;
      }
    }
    // Password is optional: empty keeps the current one.
    const passwordToSave = newPassword;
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
    if (Object.keys(changes).length === 0) {
      router.back();
      return;
    }
    const session = useAuthStore.getState().token;
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await saveProfileChanges(userId, changes);
      if (!mounted.current || saved.status === 'stale') return;
      if (saved.status === 'reauthenticate') {
        toast.error(t('edit.failed'), 'Your password was updated, but the secure session could not be refreshed. Sign in again with your new password.');
        router.replace('/auth/login');
        return;
      }
      setNewPassword('');
      if (saved.passwordChanged) toast.success(t('validation.passwordSaved'), t('validation.passwordSavedSub'));
      else toast.success(t('edit.saved'), t('edit.savedSub'));
      router.back();
    } catch (e) {
      const auth = useAuthStore.getState();
      if (!mounted.current || auth.userId !== userId || auth.token !== session) return;
      toast.error(
        t('edit.error'),
        e instanceof Error ? e.message : t('edit.errorSub')
      );
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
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
              editable={!saving}
              maxLength={150}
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
              editable={!saving}
              maxLength={100}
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
              editable={!saving}
              maxLength={50}
              icon={Phone}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('edit.phonePlaceholder')}
              keyboardType="phone-pad"
              returnKeyType="done"
            />
            <FloatingInput
              label={t('validation.newPassword')}
              editable={!saving}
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
  loading: { marginTop: 40 },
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
