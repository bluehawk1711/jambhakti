import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { BackButton } from '@/components/ui/back-button';
import { Text } from '@/components/ui/text';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  showSearch?: boolean;
  onSearch?: () => void;
  right?: React.ReactNode;
  large?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  showSearch = false,
  onSearch,
  right,
  large = true,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');

  const handleSearch = () => {
    triggerHaptic('impact-light');
    if (onSearch) onSearch();
    else router.push('/(tabs)/search');
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 8,
          backgroundColor: 'transparent',
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.left}>
          {showBack && (
            <BackButton
              onPress={() => router.back()}
              style={{ marginRight: 2 }}
            />
          )}
          <View style={styles.titleWrap}>
            {subtitle ? (
              <Text variant="caption" style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
            <Text
              variant="title"
              style={large ? styles.titleLarge : styles.title}
              numberOfLines={1}
            >
              {title}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          {right}
          {showSearch && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Search"
              style={[styles.iconBtn, { backgroundColor: card, borderColor: border }]}
              onPress={handleSearch}
            >
              <Search size={20} color={primary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  titleWrap: {
    flex: 1,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  titleLarge: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
