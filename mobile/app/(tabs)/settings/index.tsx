import { api } from '@/lib/api/apiMethods';
import type { ApiAppDetails } from '@/types/api';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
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

const APP_VERSION = '1.0.0';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, logout } = useAuthStore();
  const [appDetails, setAppDetails] = useState<ApiAppDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const details = await api.getAppDetails();
        if (!cancelled) setAppDetails(details);
      } catch {
        // App details are optional; screen works without them
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.duration(450)} style={styles.header}>
          <View>
            <Text style={styles.headerLabel}>Customize</Text>
            <Text style={styles.headerTitle}>Settings</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="settings" size={24} color="#FF6B00" />
          </View>
        </Animated.View>

        {/* Appearance */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.rowIcon, { backgroundColor: '#FF6B0020' }]}>
                <Ionicons name="contrast-outline" size={20} color="#FF6B00" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Theme</Text>
                <Text style={styles.rowSubtext}>Light or dark mode</Text>
              </View>
              <ModeToggle />
            </View>
          </View>
        </Animated.View>

        {/* App info from backend app_details */}
        <Animated.View entering={FadeInDown.delay(160).duration(400)}>
          <Text style={styles.sectionTitle}>App</Text>
          <View style={styles.card}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#FF6B00" />
              </View>
            ) : (
              <>
                <SettingRow
                  icon="information-circle-outline"
                  color="#007AFF"
                  label="Version"
                  value={appDetails?.app_version || APP_VERSION}
                />
                {appDetails?.app_name ? (
                  <SettingRow
                    icon="sparkles-outline"
                    color="#30D158"
                    label="App"
                    value={appDetails.app_name}
                  />
                ) : null}
                <SettingRow
                  icon="checkmark-circle-outline"
                  color="#AF52DE"
                  label="Check for updates"
                  value="Tap to check"
                  onPress={handleCheckUpdate}
                  chevron
                />
                <SettingRow
                  icon="document-text-outline"
                  color="#FF9500"
                  label="Privacy policy"
                  value="View"
                  onPress={handlePrivacy}
                  chevron
                  last
                />
              </>
            )}
          </View>
        </Animated.View>

        {/* Support */}
        <Animated.View entering={FadeInDown.delay(240).duration(400)}>
          <Text style={styles.sectionTitle}>Support</Text>
          <View style={styles.card}>
            <SettingRow
              icon="mail-outline"
              color="#FF6B00"
              label="Contact us"
              value={appDetails?.app_email || 'Not configured'}
              onPress={handleContact}
              chevron
            />
            {appDetails?.app_website ? (
              <SettingRow
                icon="globe-outline"
                color="#007AFF"
                label="Website"
                value={appDetails.app_website.replace(/^https?:\/\//, '')}
                onPress={handleWebsite}
                chevron
              />
            ) : null}
            <SettingRow
              icon="star-outline"
              color="#FFD60A"
              label="Rate this app"
              value="Feedback welcome"
              chevron
              last
            />
          </View>
        </Animated.View>

        {/* Account */}
        {user && (
          <Animated.View entering={FadeInDown.delay(320).duration(400)}>
            <Text style={styles.sectionTitle}>Account</Text>
            <View style={styles.card}>
              <SettingRow
                icon="person-outline"
                color="#30D158"
                label="Profile"
                value={user.name}
                onPress={() => router.push('/(tabs)/profile')}
                chevron
              />
              <TouchableOpacity style={styles.logoutRow} onPress={handleLogout}>
                <View style={[styles.rowIcon, { backgroundColor: '#FF6B6B20' }]}>
                  <Ionicons name="log-out-outline" size={20} color="#FF6B6B" />
                </View>
                <Text style={styles.logoutText}>Log out</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Footer */}
        <Animated.View entering={FadeIn.delay(400).duration(500)} style={styles.footer}>
          <LinearGradient
            colors={['#FF6B0030', '#FF6B0000']}
            style={styles.footerGradient}
          >
            <Ionicons name="heart" size={20} color="#FF6B00" />
            <Text style={styles.footerText}>
              {appDetails?.app_name || 'Jambhakti'} • Made with devotion
            </Text>
            {appDetails?.app_developed_by ? (
              <Text style={styles.footerSubtext}>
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
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  value: string;
  onPress?: () => void;
  chevron?: boolean;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, !last && styles.rowBorder]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
      {chevron && (
        <Ionicons name="chevron-forward" size={16} color="#555" />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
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
    color: '#A0A0A0',
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A0A0A0',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
    marginTop: 8,
  },
  card: {
    backgroundColor: '#141414',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#242424',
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
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222',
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
    color: '#FFFFFF',
  },
  rowSubtext: {
    fontSize: 12,
    color: '#A0A0A0',
    marginTop: 1,
  },
  rowValue: {
    fontSize: 13,
    color: '#A0A0A0',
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
    color: '#FF6B6B',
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
    color: '#FFFFFF',
  },
  footerSubtext: {
    fontSize: 12,
    color: '#A0A0A0',
  },
});
