import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Pencil } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { Text } from '@/components/ui/text';
import { GRADIENTS } from '@/theme/globals';

interface AccountCardProps {
  name: string;
  email: string;
  avatarUrl?: string;
  favoriteCount: number;
  playlistCount: number;
  onEdit: () => void;
}

/**
 * Settings header card: avatar + identity + a compact favourites/playlists
 * summary, with a single "Edit" action. Kept out of the settings screen so
 * that file stays under the 500-line cap.
 */
export function AccountCard({
  name,
  email,
  avatarUrl,
  favoriteCount,
  playlistCount,
  onEdit,
}: AccountCardProps) {
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');
  const { t } = useTranslation();

  const initial = (name || 'U').trim().charAt(0).toUpperCase();

  const handleEdit = () => {
    triggerHaptic('impact-light');
    onEdit();
  };

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
      <View style={styles.topRow}>
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={styles.avatar}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <LinearGradient
            colors={GRADIENTS.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text variant="body" style={[styles.avatarText, { color: primaryFg }]}>
              {initial}
            </Text>
          </LinearGradient>
        )}

        <View style={styles.identity}>
          <Text variant="body" style={[styles.name, { color: foreground }]} numberOfLines={1}>
            {name}
          </Text>
          <Text variant="caption" style={[styles.email, { color: muted }]} numberOfLines={1}>
            {email}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.editButton, { backgroundColor: primary }]}
          onPress={handleEdit}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('profile.edit')}
        >
          <Pencil size={14} color={primaryFg} />
          <Text variant="caption" style={[styles.editText, { color: primaryFg }]}>
            {t('settings.edit')}
          </Text>
        </TouchableOpacity>
      </View>

      <Text variant="caption" style={[styles.summary, { color: muted }]}>
        {t('settings.accountSummary', undefined, {
          favorites: favoriteCount,
          playlists: playlistCount,
        })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  identity: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  email: {
    fontSize: 12,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
  },
  editText: {
    fontSize: 12,
    fontWeight: '700',
  },
  summary: {
    fontSize: 12,
    fontWeight: '600',
  },
});
