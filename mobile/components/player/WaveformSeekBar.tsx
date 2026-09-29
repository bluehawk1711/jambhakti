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
  /** Phase offset so the pulse travels along the row. */
  index: number;
  /** Resting height, 0..1 of the track. */
  height: number;
  played: boolean;
  color: string;
}

/**
 * One waveform bar. `memo` + shared-value animation means position ticks only
 * re-render the bar(s) whose `played` color flips — the pulse itself never
 * touches React.
 */
const WaveBar = memo(function WaveBar({
  clock,
  index,
  height,
  played,
  color,
}: WaveBarProps) {
  // transform: scaleY — GPU-composited (no per-frame layout).
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scaleY: 1 + 0.09 * Math.sin(clock.value * Math.PI * 2 + index * 0.6),
      },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.bar,
        pulseStyle,
        {
          height: `${Math.round(Math.min(1, height) * 100)}%`,
          backgroundColor: color,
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
  const isDragging = useSharedValue(false);
  // Wave clock: 0 → 1 per loop; every bar derives its pulse from this one
  // shared value (per-bar phase applied inside the worklet).
  const clock = useSharedValue(0);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => subscription.remove();
  }, []);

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

  const ratio = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;
  const visualRatio = dragRatio ?? ratio;

  // `position` only advances while playing, so a dragRatio left set after the
  // gesture ends goes stale. Clearing on an uncommitted ratio change keeps the
  // drag overlay from sticking (React's prev-state render adjustment, not an
  // effect, so no cascading render).
  const [prevRatio, setPrevRatio] = useState(ratio);
  if (dragRatio != null && Math.abs(ratio - prevRatio) > 0.001) {
    setPrevRatio(ratio);
    setDragRatio(null);
  }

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

  const seekToRatio = (value: number, force: boolean) => {
    if (trackWidth.value <= 0 || duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, value));
    if (force) {
      setDragRatio(null);
      onSeek(clamped * duration);
    } else {
      setDragRatio(clamped);
    }
  };

  const handleDragUpdate = (x: number) => {
    seekToRatio(x / trackWidth.value, false);
  };

  const handleTap = (x: number) => {
    seekToRatio(x / trackWidth.value, true);
  };

  const handleDragEnd = () => {
    if (!isDragging.value) return;
    isDragging.value = false;
    if (dragRatio == null || duration <= 0) return;
    onSeek(dragRatio * duration);
    setDragRatio(null);
  };

  const panGesture = Gesture.Pan()
    .onStart((event) => {
      isDragging.value = true;
      runOnJS(handleDragUpdate)(event.x);
    })
    .onUpdate((event) => {
      runOnJS(handleDragUpdate)(event.x);
    })
    .onFinalize(() => {
      runOnJS(handleDragEnd)();
    });

  const tapGesture = Gesture.Tap().onEnd((event, success) => {
    if (success) runOnJS(handleTap)(event.x);
  });

  const gesture = Gesture.Race(panGesture, tapGesture);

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
          {heights.map((h, i) => {
            const played = i / bars <= visualRatio;
            return (
              <WaveBar
                key={i}
                clock={clock}
                index={i}
                height={h}
                played={played}
                color={played ? primary : unplayedColor}
              />
            );
          })}
        </View>
        {/* Thumb dot riding the playhead, like the mockup */}
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: `${Math.round(visualRatio * 100)}%`,
              backgroundColor: primary,
              shadowColor: primary,
            },
          ]}
        />
        {/* Muted keeps a11y contrast on the invisible fill track */}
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
