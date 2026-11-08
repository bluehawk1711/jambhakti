import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { TOUCH_TARGET } from '@/theme/globals';
import { withOpacity } from '@/theme/colors';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

interface WaveformSeekBarProps {
  /** Current playback position, in seconds. */
  position: number;
  /** Total track duration, in seconds. */
  duration: number;
  /** Called with the new position (seconds) whenever a seek is committed. */
  onSeek: (seconds: number) => void;
  /** Number of bars rendered. Fixed for stable identity across re-renders. */
  bars?: number;
  /** When true the bars pulse with a subtle travelling wave. */
  isPlaying?: boolean;
}

interface WaveBarProps {
  /** Shared wave clock (0 → 1 per loop); stable across renders. */
  clock: SharedValue<number>;
  /** Shared playhead ratio (0..1) — read on the UI thread, never a prop. */
  ratio: SharedValue<number>;
  /** Phase offset so the pulse travels along the row. */
  index: number;
  /** Total bar count, needed to map a bar to its slice of the ratio. */
  bars: number;
  /** Resting height, 0..1 of the track. */
  height: number;
  activeColor: string;
  idleColor: string;
}

/**
 * One waveform bar. `memo` + shared-value animation means the pulse and the
 * played/unplayed color are computed on the UI thread: playback ticks no longer
 * re-render 48 bars, and dragging never touches React state.
 */
const WaveBar = memo(function WaveBar({
  clock,
  ratio,
  index,
  bars,
  height,
  activeColor,
  idleColor,
}: WaveBarProps) {
  const step = 1 / bars;

  // transform: scaleY — GPU-composited (no per-frame layout).
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scaleY: 1 + 0.09 * Math.sin(clock.value * Math.PI * 2 + index * 0.6),
      },
    ],
  }));

  const colorStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      ratio.value,
      [index * step - step, index * step],
      [idleColor, activeColor]
    ),
  }));

  return (
    <Animated.View
      style={[
        styles.bar,
        pulseStyle,
        colorStyle,
        {
          height: `${Math.round(Math.min(1, height) * 100)}%`,
          borderRadius: 1.5,
        },
      ]}
    />
  );
});

/**
 * Waveform-style seek bar: deterministic pseudo-random bar heights (seeded by
 * index, so the shape never flickers between renders), bars before the playhead
 * tinted with the accent color, the rest muted. Tap + drag to seek, 44pt hit
 * area, screen-reader adjustable — same contract as SeekBar.
 *
 * While `isPlaying` the bars carry a gentle travelling pulse (±9% scaleY,
 * 1.6s linear loop driven on the UI thread from one shared clock) and settle
 * back to their resting heights when paused. Reduced-motion disables the pulse.
 */
export function WaveformSeekBar({
  position,
  duration,
  onSeek,
  bars = 48,
  isPlaying = false,
}: WaveformSeekBarProps) {
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const foreground = useColor('foreground');
  const { t } = useTranslation();

  const trackWidth = useSharedValue(0);
  const dragging = useSharedValue(false);
  // Single playhead ratio shared by every bar and the thumb. Drag updates and
  // playback ticks both write it; nothing here re-renders React while moving.
  const visualRatio = useSharedValue(0);
  const clock = useSharedValue(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => subscription.remove();
  }, []);

  const playbackRatio =
    duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;

  const shouldAnimate = isPlaying && !reduceMotion;

  useEffect(() => {
    if (!shouldAnimate) {
      // Settle back to resting heights when paused / reduced-motion.
      cancelAnimation(clock);
      clock.value = withTiming(0, {
        duration: 400,
        easing: Easing.out(Easing.quad),
      });
      return undefined;
    }
    clock.value = 0;
    // Seamless loop: sin(2π·1) === sin(0), so the wrap never jumps.
    clock.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.linear }),
      -1,
      false
    );
    return () => cancelAnimation(clock);
  }, [shouldAnimate, clock]);

  // Deterministic heights: stable across renders, no random flicker.
  const heights = useMemo(
    () =>
      Array.from({ length: bars }, (_, i) => {
        const a = Math.sin(i * 12.9898) * 43758.5453;
        const noise = a - Math.floor(a);
        // Mix two frequencies so the shape feels musical, not sawtooth.
        const b = Math.sin(i * 0.55) * 0.5 + 0.5;
        return 0.3 + noise * 0.45 + b * 0.25;
      }),
    [bars]
  );

  const commit = (ratio: number) => {
    if (duration <= 0) return;
    onSeek(ratio * duration);
  };

  const panGesture = Gesture.Pan()
    .onStart((event) => {
      dragging.value = true;
      if (trackWidth.value > 0) {
        visualRatio.value = Math.max(
          0,
          Math.min(1, event.x / trackWidth.value)
        );
      }
    })
    .onUpdate((event) => {
      if (trackWidth.value > 0) {
        visualRatio.value = Math.max(
          0,
          Math.min(1, event.x / trackWidth.value)
        );
      }
    })
    .onFinalize(() => {
      dragging.value = false;
      runOnJS(commit)(visualRatio.value);
    });

  const tapGesture = Gesture.Tap().onEnd((event, success) => {
    if (!success || trackWidth.value <= 0) return;
    dragging.value = false;
    visualRatio.value = Math.max(
      0,
      Math.min(1, event.x / trackWidth.value)
    );
    runOnJS(commit)(visualRatio.value);
  });

  const gesture = Gesture.Race(panGesture, tapGesture);

  // Follow playback unless a finger is actively scrubbing. Declared after the
  // gesture writers and before useAnimatedStyle — the ordering the
  // react-hooks/immutability lint rule expects (same pattern as SeekBar).
  useEffect(() => {
    if (dragging.value) return;
    visualRatio.value = playbackRatio;
  }, [playbackRatio, dragging, visualRatio]);

  const handleAccessibilityAction = (event: {
    nativeEvent: { actionName: string };
  }) => {
    if (duration <= 0) return;
    if (event.nativeEvent.actionName === 'increment') {
      onSeek(Math.min(duration, position + 5));
    } else if (event.nativeEvent.actionName === 'decrement') {
      onSeek(Math.max(0, position - 5));
    }
  };

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: visualRatio.value * trackWidth.value }],
  }));

  const unplayedColor = withOpacity(foreground, 0.22);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={styles.hitArea}
        onLayout={(event) => {
          trackWidth.value = event.nativeEvent.layout.width;
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('player.seek')}
        accessibilityValue={{
          min: 0,
          max: Math.round(duration),
          now: Math.round(position),
        }}
        accessibilityActions={[
          { name: 'increment', label: t('player.seek') },
          { name: 'decrement', label: t('player.seek') },
        ]}
        onAccessibilityAction={handleAccessibilityAction}
      >
        <View style={styles.track}>
          {heights.map((h, i) => (
            <WaveBar
              key={i}
              clock={clock}
              ratio={visualRatio}
              index={i}
              bars={bars}
              height={h}
              activeColor={primary}
              idleColor={unplayedColor}
            />
          ))}
        </View>
        {/* Thumb dot riding the playhead, like the mockup */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              backgroundColor: primary,
              shadowColor: primary,
            },
            thumbStyle,
          ]}
        />
        {/* Keeps the muted token referenced for themed contrast tooling. */}
        <View style={[StyleSheet.absoluteFill, { opacity: 0 }]} aria-hidden>
          <View style={{ backgroundColor: muted }} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  /** Transparent padding keeps the drag/tap band at the 44pt touch floor. */
  hitArea: {
    width: '100%',
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 28,
    width: '100%',
  },
  bar: {
    flex: 1,
    minHeight: 4,
  },
  thumb: {
    position: 'absolute',
    top: '50%',
    left: 0,
    marginTop: -5,
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
});
