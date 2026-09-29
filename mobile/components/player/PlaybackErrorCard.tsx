import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { RADIUS, SPACING } from '@/theme/globals';
import { withOpacity } from '@/theme/colors';

interface PlaybackErrorCardProps {
  error: string | null;
  onRetry: () => void;
}

/** Inline error card under the seek bar with a retry action. */
export function PlaybackErrorCard({ error, onRetry }: PlaybackErrorCardProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const errorColor = useColor('error');
  const { t } = useTranslation();

  return (
    <View style={[styles.statusCard, { backgroundColor: withOpacity(errorColor, 0.12) }]}>
      <TriangleAlert size={18} color={errorColor} />
      <View style={styles.statusText}>
        <Text variant="caption" style={{ color: foreground, fontWeight: '600' }}>
          {t('player.errorTitle', "Couldn't play this track")}
        </Text>
        <Text variant="caption" style={{ color: muted }} numberOfLines={2}>
          {error ?? t('player.errorSub', 'Check your connection and try again.')}
        </Text>
      </View>
      <Pressable
        onPress={onRetry}
        style={[styles.retryButton, { backgroundColor: primary }]}
        accessibilityRole="button"
        accessibilityLabel={t('player.retry', 'Try again')}
      >
        <Text variant="caption" style={{ color: primaryForeground, fontWeight: '700' }}>
          {t('player.retry', 'Try again')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    marginHorizontal: 30,
    marginTop: SPACING.sm,
  },
  statusText: {
    flex: 1,
    gap: 2,
  },
  retryButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
});
