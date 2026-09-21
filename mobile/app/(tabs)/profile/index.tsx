import { useAuthStore } from '@/lib/store/useAuthStore';
import { useFavorites } from '@/lib/api/queries';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { ProfileEditModal } from '@/components/ProfileEditModal';
import { MenuItem } from '@/components/MenuItem';
import { api } from '@/lib/api/apiMethods';

const AVATAR_COLORS_LIGHT = ['#FF6B00', '#FF8C33', '#FFB366'] as const;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuthStore();
  const favorites = useFavorites(user?.id).data ?? [];

  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');
  const green = useColor('green');
  const blue = useColor('blue');

  const [editVisible, setEditVisible] = useState(false);
  const [stats] = useState({ songs: 0, minutes: 0 });

  const userId = user?.id;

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
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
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

            <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.actionsRow}>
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
            onPress={() => router.push('/(tabs)/favorites')}
          />
          <MenuItem
            icon="disc-outline"
            color={green}
            label="Albums"
            subtext="Browse devotional albums"
            onPress={() => router.push('/(tabs)/albums')}
          />
          <MenuItem
            icon="settings-outline"
            color={blue}
            label="Settings"
            subtext="Theme, notifications, about"
            onPress={() => router.push('/(tabs)/settings')}
          />
          <MenuItem
            icon="log-out-outline"
            color={destructive}
            label="Log out"
            subtext="Sign out of this device"
            onPress={handleLogout}
            last
          />
        </Animated.View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <ProfileEditModal visible={editVisible} onClose={() => setEditVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  heroGradient: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  avatarWrap: { position: 'relative', marginBottom: 14 },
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
  avatarText: { fontSize: 42, fontWeight: 'bold', color: '#FFFFFF' },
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
  userName: { fontSize: 24, fontWeight: 'bold' },
  userEmail: { fontSize: 14, marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  editText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
  },
  logoutText: { fontSize: 14, fontWeight: '500' },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 16,
    justifyContent: 'space-around',
  },
  statItem: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 20, fontWeight: 'bold' },
  statLabel: { fontSize: 12 },
  statDivider: { width: 1, height: '80%', alignSelf: 'center' },
  menuCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
});
