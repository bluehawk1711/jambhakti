import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { RADIUS, SPACING, TYPE } from '@/theme/globals';
import { memo, useEffect } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  radius?: number;
  style?: ViewStyle;
}

/**
 * Single pulsing block. No border — hairline borders read as white outlines in
 * dark mode. Base fill is the themed `muted` surface with an opacity pulse;
 * static `opacity: 0.6` outside the animation flattened the pulse entirely.
 */
export const Skeleton = memo(function Skeleton({
  width = '100%',
  height = 16,
  radius = RADIUS.sm,
  style,
}: SkeletonProps) {
  const muted = useColor('muted');
  const progress = useSharedValue(1);

  // Pulse 1 → 0.45 → 1 on a steady loop. Effect (not render) so the animation
  // write is declared before progress's first capture in useAnimatedStyle.
  useEffect(() => {
    progress.value = withRepeat(
      withTiming(0.45, { duration: 650, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(progress);
    };
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: muted,
        },
        animatedStyle,
        style,
      ]}
    />
  );
});

export interface SongSkeletonProps {
  count?: number;
  style?: ViewStyle;
}

/** Row skeleton matching MusicListItem layout. */
export const SongSkeleton = memo(function SongSkeleton({
  count = 6,
  style,
}: SongSkeletonProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ gap: SPACING.md }, style]}
    >
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={styles.songRow}>
          <Skeleton width={48} height={48} radius={RADIUS.md} />
          <View style={styles.songMeta}>
            <Skeleton width="70%" height={14} />
            <Skeleton width="45%" height={12} />
          </View>
          <Skeleton width={36} height={14} radius={RADIUS.sm} />
        </View>
      ))}
    </View>
  );
});

export interface CardSkeletonProps {
  count?: number;
  columns?: number;
  style?: ViewStyle;
  /**
   * `square` = aspect-ratio art + name + meta lines (albums/playlists grids).
   * `tall` = fixed-height block (generic cards).
   */
  variant?: 'square' | 'tall';
}

/** Grid card skeletons matching album/playlist cards. */
export const CardSkeleton = memo(function CardSkeleton({
  count = 4,
  columns = 2,
  style,
  variant = 'tall',
}: CardSkeletonProps) {
  const itemWidth: `${number}%` = `${Math.floor((100 - (columns - 1) * 5) / columns)}%`;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: SPACING.md,
        },
        style,
      ]}
    >
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={{
            width: itemWidth,
            maxWidth: itemWidth,
            flexGrow: 1,
            gap: SPACING.sm,
          }}
        >
          {variant === 'square' ? (
            <View style={styles.squareArt}>
              <Skeleton width="100%" height="100%" radius={RADIUS.lg} />
              <View style={styles.squareBadge}>
                <Skeleton width={34} height={34} radius={17} />
              </View>
            </View>
          ) : (
            <Skeleton width="100%" height={140} radius={RADIUS.lg} />
          )}
          <Skeleton width="80%" height={14} />
          <Skeleton width="50%" height={12} />
        </View>
      ))}
    </View>
  );
});

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  style?: ViewStyle;
}

/** Icon-in-circle empty state (matches favorites screen pattern). */
export const EmptyState = memo(function EmptyState({
  icon,
  title,
  subtitle,
  action,
  style,
}: EmptyStateProps) {
  const primary = useColor('primary');
  const card = useColor('card');
  const textMuted = useColor('textMuted');

  return (
    <View style={[styles.empty, style]}>
      {icon ? (
        <View style={[styles.emptyIcon, { backgroundColor: card, borderColor: `${primary}40` }]}>
          {icon}
        </View>
      ) : null}
      <Text variant="subtitle" style={styles.emptyTitle} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="caption" style={[styles.emptySub, { color: textMuted }]}>
          {subtitle}
        </Text>
      ) : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
});

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: ViewStyle;
}

/** Standard error + retry block used across list/detail screens. */
export const ErrorState = memo(function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  style,
}: ErrorStateProps) {
  const destructive = useColor('destructive');
  const textMuted = useColor('textMuted');
  const card = useColor('card');

  return (
    <View style={[styles.empty, style]} accessibilityRole="alert">
      <View style={[styles.emptyIcon, { backgroundColor: card, borderColor: `${destructive}40` }]}>
        <Text style={{ fontSize: TYPE.title, color: destructive }}>!</Text>
      </View>
      <Text variant="subtitle" style={styles.emptyTitle} accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        <Text variant="caption" style={[styles.emptySub, { color: textMuted }]}>
          {message}
        </Text>
      ) : null}
      {onRetry ? (
        <View style={styles.emptyAction}>
          <RetryButton onPress={onRetry} label={retryLabel} />
        </View>
      ) : null}
    </View>
  );
});

function RetryButton({ onPress, label }: { onPress: () => void; label: string }) {
  const primary = useColor('primary');
  const primaryFg = useColor('primaryForeground');

  return (
    <Animated.View>
      <Text
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[
          styles.retryBtn,
          { backgroundColor: primary, color: primaryFg },
        ]}
      >
        {label}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  songMeta: {
    flex: 1,
    gap: SPACING.xs,
  },
  squareArt: {
    width: '100%',
    aspectRatio: 1,
  },
  squareBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptySub: {
    textAlign: 'center',
    maxWidth: 280,
  },
  emptyAction: {
    marginTop: SPACING.md,
  },
  retryBtn: {
    overflow: 'hidden',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.pill,
    fontSize: TYPE.bodySm,
    fontWeight: '600',
    textAlign: 'center',
    minWidth: 100,
  },
});
