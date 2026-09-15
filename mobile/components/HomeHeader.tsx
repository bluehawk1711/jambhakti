import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';

interface HomeHeaderProps {
  userName: string;
  avatarUrl?: string;
}

export function HomeHeader({ userName, avatarUrl }: HomeHeaderProps) {
  const insets = useSafeAreaInsets();
  const primary = useColor('primary');
  const card = useColor('card');
  const border = useColor('border');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      {/* Left - Avatar + Greeting */}
      <View style={styles.leftSection}>
        <View style={[styles.avatarContainer, { borderColor: primary }]}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: card }]}>
              <Ionicons name="person" size={24} color={foreground} />
            </View>
          )}
        </View>
        <View style={styles.greetingContainer}>
          <Text style={[styles.greeting, { color: muted }]}>Hey,</Text>
          <Text style={[styles.userName, { color: primary }]}>{userName}</Text>
        </View>
      </View>

      {/* Right - Search + Favorites */}
      <View style={styles.rightSection}>
        <TouchableOpacity
          style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/(tabs)/search')}
        >
          <Ionicons name="search" size={22} color={foreground} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push('/(tabs)/favorites')}
        >
          <Ionicons name="heart-outline" size={22} color={foreground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  greeting: {
    fontSize: 16,
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
