import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { router } from 'expo-router';
import { Clock, Heart, ListMusic, Mic, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import type { Href } from 'expo-router';

interface QuickAccessItem {
  icon: LucideIcon;
  label: string;
  href: Href;
  color: string;
}

export function HomeQuickAccess() {
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const blue = useColor('blue');
  const purple = useColor('purple');
  const green = useColor('green');
  const { t } = useTranslation();

  const items: QuickAccessItem[] = [
    { icon: Heart, label: t('home.likedSongs'), href: '/favorites', color: primary },
    { icon: Clock, label: t('home.recent'), href: '/(tabs)/(home)/recent', color: blue },
    { icon: Mic, label: t('home.artists'), href: '/(tabs)/(home)/artists', color: purple },
    { icon: ListMusic, label: t('playlists.title'), href: '/(tabs)/(home)/playlists', color: green },
  ];

  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <TouchableOpacity
          key={item.label}
          style={[styles.item, { backgroundColor: card, borderColor: border }]}
          onPress={() => router.push(item.href)}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.open').replace('{name}', item.label)}
        >
          <View style={[styles.icon, { backgroundColor: `${item.color}20` }]}>
            <item.icon size={24} color={item.color} />
          </View>
          <Text variant="body" style={[styles.label, { color: foreground }]}>
            {item.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  item: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
});
