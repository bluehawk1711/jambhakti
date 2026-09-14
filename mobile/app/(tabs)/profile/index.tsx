import { useAuthStore } from '@/lib/store/useAuthStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { api } from '@/lib/api/apiMethods';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '@/components/ui/toast';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';

const AVATAR_COLORS_LIGHT = ['#FF6B00', '#FF8C33', '#FFB366'] as const;
const AVATAR_COLORS_DARK = ['#FF6B00', '#FF8C33', '#FFB366'] as const;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, setUser, logout } = useAuthStore();
  const { favorites } = useApiStore();

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const input = useColor('input');
  const green = useColor('green');
  const blue = useColor('blue');

  const [editVisible, setEditVisible] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  // Profile stats (server-backed where available)
  const [stats] = useState({ songs: 0, minutes: 0 });

  // Sync edit fields from the store whenever user identity changes.
  // Derived-state sync (not a cascading render): fields mirror the store.
  const storedName = user?.name ?? '';
  const storedEmail = user?.email ?? '';
  const [syncedIdentity, setSyncedIdentity] = useState({
    name: storedName,
    email: storedEmail,
  });
  if (syncedIdentity.name !== storedName || syncedIdentity.email !== storedEmail) {
    setSyncedIdentity({ name: storedName, email: storedEmail });
    setName(storedName);
    setEmail(storedEmail);
  }

  const userId = user?.id;

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const profile = await api.getProfile(userId);
      if (profile?.phone) setPhone(profile.phone);
    } catch {
      // Profile fetch is best-effort; local stats still shown
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await refreshProfile();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshProfile]);

  const handleSave = async () => {
    if (!userId) return;
    if (!name.trim() || !email.trim()) {
      toast.error('Missing info', 'Name and email are required.');
      return;
    }
    setSaving(true);
    try {
      const result = await api.updateProfile(
        userId,
        name.trim(),
        email.trim(),
        phone.trim()
      );
      if (String(result.success) === '1') {
        setUser({ id: userId, name: name.trim(), email: email.trim() });
        toast.success('Profile updated', 'Your changes have been saved.');
        setEditVisible(false);
      } else {
        toast.error('Update failed', result.msg || 'Please try again.');
      }
    } catch (e) {
      toast.error(
        'Error',
        e instanceof Error ? e.message : 'Could not update profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = useCallback(() => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          logout();
          router.replace('/auth');
        },
      },
    ]);
  }, [logout]);

  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero card */}
        <Animated.View entering={FadeInUp.duration(500)}>
          <LinearGradient
            colors={[`${primary}26`, `${background}00`]}
            style={styles.heroGradient}
          >
            <View style={styles.avatarWrap}>
              <LinearGradient
                colors={[...AVATAR_COLORS_LIGHT]}
                style={[styles.avatar, { borderColor: `${primary}60`, shadowColor: primary }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Text style={styles.avatarText}>{initial}</Text>
              </LinearGradient>
              <View style={[styles.onlineDot, { borderColor: background }]} />
            </View>

            <Text style={[styles.userName, { color: foreground }]}>{user?.name || 'Guest'}</Text>
            <Text style={[styles.userEmail, { color: muted }]}>{user?.email || 'Not signed in'}</Text>

            <Animated.View
              entering={FadeInDown.delay(150).duration(400)}
              style={styles.actionsRow}
            >
              <TouchableOpacity
                style={[styles.editButton, { backgroundColor: primary, shadowColor: primary }]}
                onPress={() => setEditVisible(true)}
              >
                <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                <Text style={styles.editText}>Edit Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.logoutButton, { backgroundColor: card, borderColor: `${destructive}40` }]}
                onPress={handleLogout}
              >
                <Ionicons name="log-out-outline" size={16} color={destructive} />
                <Text style={[styles.logoutText, { color: destructive }]}>Log out</Text>
              </TouchableOpacity>
            </Animated.View>
          </LinearGradient>
        </Animated.View>

        {/* Stats */}
        <Animated.View
          entering={FadeInDown.delay(200).duration(400)}
          style={[styles.statsCard, { backgroundColor: card, borderColor: border }]}
        >
          <View style={styles.statItem}>
            <Ionicons name="heart" size={20} color={primary} />
            <Text style={[styles.statValue, { color: foreground }]}>{favorites.length}</Text>
            <Text style={[styles.statLabel, { color: muted }]}>Favorites</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: border }]} />
          <View style={styles.statItem}>
            <Ionicons name="musical-notes" size={20} color={green} />
            <Text style={[styles.statValue, { color: foreground }]}>{stats.songs}</Text>
            <Text style={[styles.statLabel, { color: muted }]}>Songs</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: border }]} />
          <View style={styles.statItem}>
            <Ionicons name="time-outline" size={20} color={blue} />
            <Text style={[styles.statValue, { color: foreground }]}>{stats.minutes}</Text>
            <Text style={[styles.statLabel, { color: muted }]}>Minutes</Text>
          </View>
        </Animated.View>

        {/* Menu */}
        <Animated.View
          entering={FadeInDown.delay(280).duration(400)}
          style={[styles.menuCard, { backgroundColor: card, borderColor: border }]}
        >
          <MenuItem
            icon="heart-outline"
            color={primary}
            label="My Favorites"
            subtext={`${favorites.length} liked songs`}
            border={border}
            foreground={foreground}
            muted={muted}
            onPress={() => router.push('/(tabs)/favorites')}
          />
          <MenuItem
            icon="disc-outline"
            color={green}
            label="Albums"
            subtext="Browse devotional albums"
            border={border}
            foreground={foreground}
            muted={muted}
            onPress={() => router.push('/(tabs)/albums')}
          />
          <MenuItem
            icon="settings-outline"
            color={blue}
            label="Settings"
            subtext="Theme, notifications, about"
            border={border}
            foreground={foreground}
            muted={muted}
            onPress={() => router.push('/(tabs)/settings')}
          />
          <MenuItem
            icon="log-out-outline"
            color={destructive}
            label="Log out"
            subtext="Sign out of this device"
            border={border}
            foreground={foreground}
            muted={muted}
            onPress={handleLogout}
            last
          />
        </Animated.View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Edit modal */}
      <Modal
        visible={editVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setEditVisible(false)}>
          <Pressable style={[styles.modalContent, { backgroundColor: card }]}>
            <View style={[styles.modalHandle, { backgroundColor: border }]} />
            <Text style={[styles.modalTitle, { color: foreground }]}>Edit Profile</Text>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: muted }]}>Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: input, borderColor: border, color: foreground }]}
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={muted}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: muted }]}>Email</Text>
              <TextInput
                style={[styles.input, { backgroundColor: input, borderColor: border, color: foreground }]}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={muted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: muted }]}>Phone</Text>
              <TextInput
                style={[styles.input, { backgroundColor: input, borderColor: border, color: foreground }]}
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone number"
                placeholderTextColor={muted}
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelButton, { backgroundColor: input, borderColor: border }]}
                onPress={() => setEditVisible(false)}
              >
                <Text style={[styles.cancelText, { color: muted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: primary, shadowColor: primary }, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function MenuItem({
  icon,
  color,
  label,
  subtext,
  onPress,
  last,
  border: borderColor,
  foreground,
  muted,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  subtext: string;
  onPress: () => void;
  last?: boolean;
  border: string;
  foreground: string;
  muted: string;
}) {
  const [pressed, setPressed] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(pressed ? 0.98 : 1, { damping: 15, stiffness: 400 }) },
    ],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <TouchableOpacity
        style={[styles.menuItem, !last && { borderBottomWidth: 1, borderBottomColor: borderColor }]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={0.85}
      >
        <View style={[styles.menuIcon, { backgroundColor: `${color}20` }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <View style={styles.menuTextWrap}>
          <Text style={[styles.menuLabel, { color: foreground }]}>{label}</Text>
          <Text style={[styles.menuSubtext, { color: muted }]}>{subtext}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={muted} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroGradient: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 14,
  },
  avatar: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
  avatarText: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#30D158',
    borderWidth: 3,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  userEmail: {
    fontSize: 14,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  editText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
  },
  logoutText: {
    fontWeight: '700',
    fontSize: 14,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 18,
    borderRadius: 18,
    borderWidth: 1,
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
    minWidth: 70,
  },
  statValue: {
    fontSize: 19,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: 34,
  },
  menuCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
    gap: 2,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  menuSubtext: {
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 36,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cancelText: {
    fontWeight: '600',
    fontSize: 15,
  },
  saveButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
