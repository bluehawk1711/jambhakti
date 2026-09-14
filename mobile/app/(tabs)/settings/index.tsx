import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModeToggle } from '@/components/ui/mode-toggle';
import { useToast } from '@/components/ui/toast';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { useConfigStore } from '@/lib/store/slices/configSlice';
import Constants from 'expo-constants';

const APP_VERSION = Constants.expoConfig?.version || '1.0.0';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, logout } = useAuthStore();
  const appDetails = useConfigStore((s) => s.appDetails);
  const loading = !useConfigStore((s) => s.isLoaded);

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const green = useColor('green');
  const blue = useColor('blue');
  const purple = useColor('purple');

  const handleContact = () => {
    if (appDetails?.app_email) {
      Linking.openURL(`mailto:${appDetails.app_email}`).catch(() => {
        toast.error('Error', 'Could not open email app.');
      });
    } else {
      toast.info('Contact', 'No contact email configured.');
    }
  };

  const handleWebsite = () => {
    if (appDetails?.app_website) {
      Linking.openURL(appDetails.app_website).catch(() => {
        toast.error('Error', 'Could not open website.');
      });
    }
  };

  const handlePrivacy = () => {
    if (appDetails?.app_privacy_policy) {
      // Privacy policy is HTML from backend — show simple info toast for now
      toast.info('Privacy Policy', 'Available on our website.');
    } else {
      toast.info('Privacy Policy', 'Not configured yet.');
    }
  };

  const handleCheckUpdate = () => {
    if (!appDetails) {
      toast.info('Up to date', `You are on v${APP_VERSION}.`);
      return;
    }
    const serverVersion = appDetails.app_version || APP_VERSION;
    if (appDetails.app_update_status === 1 && serverVersion !== APP_VERSION) {
      toast.info(
        'Update available',
        `Version ${serverVersion} is available. ${appDetails.app_update_desc || ''}`
      );
    } else {
      toast.success('Up to date', `You are on v${APP_VERSION}.`);
    }
  };

  const handleLogout = useCallback(() => {
    logout();
    router.replace('/auth');
  }, [logout]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.duration(450)} style={styles.header}>
          <View>
            <Text style={[styles.headerLabel, { color: muted }]}>Customize</Text>
            <Text style={[styles.headerTitle, { color: foreground }]}>Settings</Text>
          </View>
          <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
            <Ionicons name="settings" size={24} color={primary} />
          </View>
        </Animated.View>

        {/* Appearance */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <Text style={[styles.sectionTitle, { color: muted }]}>Appearance</Text>
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            <View style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: `${primary}20` }]}>
                <Ionicons name="contrast-outline" size={20} color={primary} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: foreground }]}>Theme</Text>
                <Text style={[styles.rowSubtext, { color: muted }]}>Light or dark mode</Text>
              </View>
              <ModeToggle />
            </View>
          </View>
        </Animated.View>

        {/* App info from backend app_details */}
        <Animated.View entering={FadeInDown.delay(160).duration(400)}>
          <Text style={[styles.sectionTitle, { color: muted }]}>App</Text>
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={primary} />
              </View>
            ) : (
              <>
                <SettingRow
                  icon="information-circle-outline"
                  color={blue}
                  label="Version"
                  value={appDetails?.app_version || APP_VERSION}
                  border={border}
                  foreground={foreground}
                  muted={muted}
                />
                {appDetails?.app_name ? (
                  <SettingRow
                    icon="sparkles-outline"
                    color={green}
                    label="App"
                    value={appDetails.app_name}
                    border={border}
                    foreground={foreground}
                    muted={muted}
                  />
                ) : null}
                <SettingRow
                  icon="checkmark-circle-outline"
                  color={purple}
                  label="Check for updates"
                  value="Tap to check"
                  onPress={handleCheckUpdate}
                  chevron
                  border={border}
                  foreground={foreground}
                  muted={muted}
                />
                <SettingRow
                  icon="document-text-outline"
                  color="#FF9500"
                  label="Privacy policy"
                  value="View"
                  onPress={handlePrivacy}
                  chevron
                  last
                  border={border}
                  foreground={foreground}
                  muted={muted}
                />
              </>
            )}
          </View>
        </Animated.View>

        {/* Support */}
        <Animated.View entering={FadeInDown.delay(240).duration(400)}>
          <Text style={[styles.sectionTitle, { color: muted }]}>Support</Text>
          <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
            <SettingRow
              icon="mail-outline"
              color={primary}
              label="Contact us"
              value={appDetails?.app_email || 'Not configured'}
              onPress={handleContact}
              chevron
              border={border}
              foreground={foreground}
              muted={muted}
            />
            {appDetails?.app_website ? (
              <SettingRow
                icon="globe-outline"
                color={blue}
                label="Website"
                value={appDetails.app_website.replace(/^https?:\/\//, '')}
                onPress={handleWebsite}
                chevron
                border={border}
                foreground={foreground}
                muted={muted}
              />
            ) : null}
            <SettingRow
              icon="star-outline"
              color="#FFD60A"
              label="Rate this app"
              value="Feedback welcome"
              chevron
              last
              border={border}
              foreground={foreground}
              muted={muted}
            />
          </View>
        </Animated.View>

        {/* Account */}
        {user && (
          <Animated.View entering={FadeInDown.delay(320).duration(400)}>
            <Text style={[styles.sectionTitle, { color: muted }]}>Account</Text>
            <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
              <SettingRow
                icon="person-outline"
                color={green}
                label="Profile"
                value={user.name}
                onPress={() => router.push('/(tabs)/profile')}
                chevron
                border={border}
                foreground={foreground}
                muted={muted}
              />
              <TouchableOpacity style={styles.logoutRow} onPress={handleLogout}>
                <View style={[styles.rowIcon, { backgroundColor: `${destructive}20` }]}>
                  <Ionicons name="log-out-outline" size={20} color={destructive} />
                </View>
                <Text style={[styles.logoutText, { color: destructive }]}>Log out</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Footer */}
        <Animated.View entering={FadeIn.delay(400).duration(500)} style={styles.footer}>
          <LinearGradient
            colors={[`${primary}30`, `${primary}00`]}
            style={styles.footerGradient}
          >
            <Ionicons name="heart" size={20} color={primary} />
            <Text style={[styles.footerText, { color: foreground }]}>
              {appDetails?.app_name || 'Jambhakti'} • Made with devotion
            </Text>
            {appDetails?.app_developed_by ? (
              <Text style={[styles.footerSubtext, { color: muted }]}>
                Developed by {appDetails.app_developed_by}
              </Text>
            ) : null}
          </LinearGradient>
        </Animated.View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function SettingRow({
  icon,
  color,
  label,
  value,
  onPress,
  chevron,
  last,
  border: borderColor,
  foreground,
  muted,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  value: string;
  onPress?: () => void;
  chevron?: boolean;
  last?: boolean;
  border: string;
  foreground: string;
  muted: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: borderColor }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: foreground }]}>{label}</Text>
      </View>
      <Text style={[styles.rowValue, { color: muted }]} numberOfLines={1}>
        {value}
      </Text>
      {chevron && (
        <Ionicons name="chevron-forward" size={16} color={muted} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 20,
  },
  headerLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
    marginTop: 8,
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
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSubtext: {
    fontSize: 12,
    marginTop: 1,
  },
  rowValue: {
    fontSize: 13,
    maxWidth: 140,
    textAlign: 'right',
  },
  loadingRow: {
    padding: 20,
    alignItems: 'center',
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 14,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    marginTop: 16,
  },
  footerGradient: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 18,
    gap: 6,
  },
  footerText: {
    fontSize: 14,
    fontWeight: '600',
  },
  footerSubtext: {
    fontSize: 12,
  },
});
