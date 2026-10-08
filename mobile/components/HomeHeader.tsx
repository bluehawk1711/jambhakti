import { router } from 'expo-router';
import { Heart, Search, User } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { TYPE } from '@/theme/globals';

interface HomeHeaderProps {
  userName: string;
  avatarUrl?: string;
}

/**
 * Mockup-style home header: circular avatar + floating search/favorite buttons
 * on the first row, then a large greeting ("Hi, <name>") below. Saffron accent
 * stays on the name for brand continuity.
 */
export function HomeHeader({ userName, avatarUrl }: HomeHeaderProps) {
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const { t } = useTranslation();

  const firstName = userName.split(' ')[0] || userName;

  const nav = (path: Parameters<typeof router.push>[0]) => {
    triggerHaptic('impact-light');
    router.push(path);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      {/* Row 1: avatar + circular actions */}
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => nav('/(tabs)/profile')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('profile.title')}
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} cachePolicy="memory-disk" />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: card }]}>
              <User size={22} color={foreground} />
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
            onPress={() => nav('/(tabs)/search')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('search.title')}
          >
            <Search size={20} color={foreground} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
            onPress={() => nav('/(tabs)/favorites')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('favorites.title')}
          >
            <Heart size={20} color={foreground} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Row 2: big greeting */}
      <Text style={[styles.greeting, { color: foreground }]}>
        {t('home.hey')}{' '}
        <Text style={{ color: primary }}>{firstName}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  greeting: {
    fontSize: TYPE.display,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
});
