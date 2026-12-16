import { useAuthStore } from '@/lib/store/useAuthStore';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useFavorites } from '@/lib/api/queries';
import { getAllPlaylists } from '@/lib/api/userPlaylists';
import { useTranslation, LANGUAGES, Language } from '@/lib/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { playbackController } from '@/lib/player/playbackController';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModeToggle } from '@/components/ui/mode-toggle';
import { useToast } from '@/components/ui/toast';
import { router, useFocusEffect } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import Constants from 'expo-constants';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SettingRow } from '@/components/SettingRow';
import { SectionHeading } from '@/components/SectionHeading';
import { AccountCard } from '@/components/AccountCard';
import { AppFooter } from '@/components/AppFooter';
import { LogoutBannerButton } from '@/components/LogoutBannerButton';
import { AlertDialog, useAlertDialog } from '@/components/ui/alert-dialog';
import { Host, Switch } from '@expo/ui';
import {
  ChevronRight,
  CircleCheck,
  Contrast,
  FileText,
  Globe,
  Info,
  Mail,
  Minimize2,
  PanelBottom,
  Phone,
  Shield,
  Star,
} from 'lucide-react-native';

const APP_VERSION = Constants.expoConfig?.version || '1.0.0';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';
const SUPPORT_PHONE = '+91 82391 03970';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, logout } = useAuthStore();
  const { t, language, setLanguage } = useTranslation();
  const appDetails = useConfigStore((s) => s.appDetails);
  const loading = !useConfigStore((s) => s.isLoaded);
  const forceUpdateEnabled = useConfigStore((s) => s.forceUpdateEnabled);
  const forceUpdateVersion = useConfigStore((s) => s.forceUpdateVersion);
  const updateMode = useConfigStore((s) => s.updateMode);
  const minimumVersionCode = useConfigStore((s) => s.minimumVersionCode);
  const hasVersionCodePolicy = useConfigStore((s) => s.hasVersionCodePolicy);
  const [langOpen, setLangOpen] = useState(false);
  const logoutDialog = useAlertDialog();
  const queryClient = useQueryClient();
  const favorites = useFavorites(user?.id).data ?? [];
  const [playlistCount, setPlaylistCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      getAllPlaylists()
        .then((rows) => setPlaylistCount(rows.length))
        .catch(() => {});
    }, [])
  );
  // `?? true`: installs persisted before this key existed lack it (persist's
  // shallow merge replaces the whole settings object).
  const autoExpandMiniPlayer = usePlayerStore(
    (s) => s.settings.autoExpandMiniPlayer ?? true
  );
  const setAutoExpandMiniPlayer = usePlayerStore((s) => s.setAutoExpandMiniPlayer);
  const tabBarStyle = usePlayerStore((s) => s.settings.tabBarStyle ?? 'floating');
  const setTabBarStyle = usePlayerStore((s) => s.setTabBarStyle);
  const dockedTabBar = tabBarStyle === 'docked';

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const green = useColor('green');
  const blue = useColor('blue');
  const purple = useColor('purple');
  const orange = useColor('orange');
  const yellow = useColor('yellow');

  const displayedVersion = APP_VERSION;
  // "Latest" only when no forced upgrade is pending — claiming it otherwise
  // would be a lie the update banner immediately contradicts.
  const installedVersionCode = Number(
    Constants.nativeBuildVersion || Constants.expoConfig?.android?.versionCode || 0
  );
  const hasUpdate = updateMode !== 'off' && (hasVersionCodePolicy
    ? Platform.OS === 'android' && installedVersionCode < minimumVersionCode
    : forceUpdateEnabled && !!forceUpdateVersion && forceUpdateVersion !== displayedVersion);

  const handleContact = () => {
    if (appDetails?.app_email) {
      Linking.openURL(`mailto:${appDetails.app_email}`).catch(() => {
        toast.error(t('common.error'), t('settings.notConfigured'));
      });
    } else {
      toast.info(t('settings.contact'), t('settings.notConfigured'));
    }
  };

  const handleWebsite = () => {
    if (appDetails?.app_website) {
      Linking.openURL(appDetails.app_website).catch(() => {
        toast.error(t('common.error'), t('settings.notConfigured'));
      });
    }
  };

  const handlePhoneCall = () => {
    const phone = (appDetails?.app_contact || SUPPORT_PHONE).replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${phone}`).catch(() => {
      toast.error(t('common.error'), t('settings.notConfigured'));
    });
  };

  // Prefer the current platform's listing; fall back to the other one so a
  // single configured store still makes Rate useful on every device.
  const storeUrl =
    (Platform.OS === 'ios' ? appDetails?.app_store_url : appDetails?.play_store_url) ||
    appDetails?.play_store_url ||
    appDetails?.app_store_url ||
    PLAY_STORE_URL;
  const handleRate = () => {
    if (!/^https?:\/\//i.test(storeUrl)) {
      toast.info(t('settings.rate'), t('settings.notConfigured'));
      return;
    }
    Linking.openURL(storeUrl).catch(() => {
      toast.error(t('common.error'), t('settings.notConfigured'));
    });
  };

  // Never sign out on a stray tap — ask first (same dialog as Profile).
  const handleLogout = useCallback(() => {
    triggerHaptic('impact-light');
    logoutDialog.open();
  }, [logoutDialog]);

  const confirmLogout = useCallback(() => {
    triggerHaptic('impact-light');
    // Full teardown per AGENTS "Clear all data on logout".
    try {
      playbackController.stopAndClear();
    } catch {
      // Player may not be initialised — logout must not depend on it.
    }
    queryClient.clear();
    logout();
    router.replace('/auth');
  }, [logout, queryClient]);

  const currentLangLabel =
    LANGUAGES.find((l) => l.code === language)?.nativeLabel ?? 'English';

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('settings.title')}
        subtitle={t('settings.eyebrow')}
        showBack
        right={<ModeToggle />}
      />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 60 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Account */}
        {user && (
          <Animated.View entering={FadeInDown.duration(400)}>
            <AccountCard
              name={user.name}
              email={user.email}
              avatarUrl={user.avatarUrl}
              favoriteCount={favorites.length}
              playlistCount={playlistCount}
              onEdit={() => router.navigate('/(tabs)/profile/edit')}
            />
          </Animated.View>
        )}

        {/* Player & Audio */}
        <Animated.View entering={FadeInDown.delay(40).duration(400)}>
          <SectionHeading label={t('settings.playerAudio')} inset={0} />
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            <View style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: `${orange}20` }]}>
                <Minimize2 size={20} color={orange} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: foreground }]}>
                  {t('settings.miniPlayerAuto')}
                </Text>
                <Text style={[styles.rowSubtext, { color: muted }]}>
                  {t('settings.miniPlayerAutoSub')}
                </Text>
              </View>
              <View
                accessibilityRole="switch"
                accessibilityState={{ checked: autoExpandMiniPlayer }}
                accessibilityLabel={t('settings.miniPlayerAuto')}
              >
                {/* Compose views only mount as direct children of <Host> — the
                    bare <Switch> threw "SwitchView must be rendered as a
                    direct child of a <Host>" and never became interactive.
                    matchContents keeps the host hugging the switch size.
                    The a11y wrapper sits OUTSIDE the host, so the composition
                    boundary stays intact. */}
                <Host matchContents>
                  <Switch
                    value={autoExpandMiniPlayer}
                    onValueChange={(next) => {
                      triggerHaptic(next ? 'toggle-on' : 'toggle-off');
                      setAutoExpandMiniPlayer(next);
                    }}
                    testID="toggle-auto-expand-mini-player"
                  />
                </Host>
              </View>
            </View>

            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <View style={[styles.rowIcon, { backgroundColor: `${primary}20` }]}>
                <PanelBottom size={20} color={primary} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: foreground }]}>
                  {t('settings.dockedTabBar')}
                </Text>
                <Text style={[styles.rowSubtext, { color: muted }]}>
                  {t('settings.dockedTabBarSub')}
                </Text>
              </View>
              <View
                accessibilityRole="switch"
                accessibilityState={{ checked: dockedTabBar }}
                accessibilityLabel={t('settings.dockedTabBar')}
              >
                <Host matchContents>
                  <Switch
                    value={dockedTabBar}
                    onValueChange={(next) => {
                      triggerHaptic(next ? 'toggle-on' : 'toggle-off');
                      setTabBarStyle(next ? 'docked' : 'floating');
                    }}
                    testID="toggle-docked-tab-bar"
                  />
                </Host>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Appearance & Language */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <SectionHeading label={t('settings.appearanceLanguage')} inset={0} />
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            <View style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: `${primary}20` }]}>
                <Contrast size={20} color={primary} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: foreground }]}>{t('settings.theme')}</Text>
                <Text style={[styles.rowSubtext, { color: muted }]}>{t('settings.themeSub')}</Text>
              </View>
              <ModeToggle />
            </View>
            <TouchableOpacity
              style={[styles.row, { borderBottomWidth: 0 }]}
              onPress={() => {
                triggerHaptic('impact-light');
                setLangOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${t('settings.language')} ${currentLangLabel}`}
            >
              <View style={[styles.rowIcon, { backgroundColor: `${purple}20` }]}>
                <Globe size={20} color={purple} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: foreground }]}>{t('settings.language')}</Text>
                <Text style={[styles.rowSubtext, { color: muted }]}>{t('settings.languageSub')}</Text>
              </View>
              <Text style={[styles.rowValue, { color: muted }]}>{currentLangLabel}</Text>
              <ChevronRight size={16} color={muted} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* App & Legal */}
        <Animated.View entering={FadeInDown.delay(120).duration(400)}>
          <SectionHeading label={t('settings.appLegal')} inset={0} />
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={primary} />
              </View>
            ) : (
              <>
                <SettingRow
                  icon={Info}
                  color={blue}
                  label={t('settings.version')}
                  value={displayedVersion}
                  badge={
                    hasUpdate ? t('settings.updateAvailable') : t('settings.latest')
                  }
                />
                <SettingRow
                  icon={FileText}
                  color={orange}
                  label={t('settings.terms')}
                  value={t('settings.view')}
                  onPress={() => router.push('/terms')}
                  chevron
                />
                <SettingRow
                  icon={Shield}
                  color={green}
                  label={t('settings.privacyPolicy')}
                  value={t('settings.view')}
                  onPress={() => router.push('/privacy')}
                  chevron
                  last
                />
              </>
            )}
          </View>
        </Animated.View>

        {/* Support & Community */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <SectionHeading label={t('settings.supportCommunity')} inset={0} />
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            <SettingRow
              icon={Mail}
              color={primary}
              label={t('settings.contact')}
              value={appDetails?.app_email || t('settings.notConfigured')}
              onPress={handleContact}
              chevron
            />
            <SettingRow
              icon={Phone}
              color={green}
              label={t('settings.phone')}
              value={appDetails?.app_contact || SUPPORT_PHONE}
              onPress={handlePhoneCall}
              chevron
            />
            {appDetails?.app_website ? (
              <SettingRow
                icon={Globe}
                color={blue}
                label={t('settings.website')}
                value={appDetails.app_website.replace(/^https?:\/\//, '')}
                onPress={handleWebsite}
                chevron
              />
            ) : null}
            <SettingRow
              icon={Star}
              color={yellow}
              label={t('settings.rate')}
              value={storeUrl ? t('settings.rateSub') : t('settings.notConfigured')}
              onPress={handleRate}
              chevron
              last
            />
          </View>
        </Animated.View>

        {/* Sign out */}
        <LogoutBannerButton
          label={t('settings.logoutAll')}
          onPress={handleLogout}
          inset={0}
        />

        {/* Footer */}
        <AppFooter brandName={appDetails?.app_name || 'Jambh Bhakti'} />
      </ScrollView>

      {/* Language picker */}
      <Modal visible={langOpen} transparent animationType="fade" onRequestClose={() => setLangOpen(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setLangOpen(false)}
        >
          <View style={[styles.modalCard, { backgroundColor: card, borderColor: border }]}>
            <Text style={[styles.modalTitle, { color: foreground }]}>{t('lang.title')}</Text>
            {LANGUAGES.map((lang) => {
              const selected = language === lang.code;
              return (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.langRow,
                    {
                      backgroundColor: selected ? `${primary}15` : 'transparent',
                      borderColor: selected ? primary : border,
                    },
                  ]}
                  onPress={() => {
                    setLanguage(lang.code as Language);
                    setLangOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={lang.nativeLabel}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.langLabel, { color: foreground }]}>{lang.nativeLabel}</Text>
                  {selected && <CircleCheck size={20} color={primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>

      <AlertDialog
        isVisible={logoutDialog.isVisible}
        onClose={logoutDialog.close}
        title={t('common.logoutTitle')}
        description={t('common.logoutMsg')}
        confirmText={t('common.logout')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          logoutDialog.close();
          confirmLogout();
        }}
        onCancel={logoutDialog.close}
      />
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingTop: 20,
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 14,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowSubtext: { fontSize: 12, marginTop: 1 },
  rowValue: { fontSize: 13, maxWidth: 140, textAlign: 'right' },
  loadingRow: { padding: 20, alignItems: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  modalCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  langLabel: { fontSize: 16, fontWeight: '600' },
});
