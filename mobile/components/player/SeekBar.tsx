import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { TOUCH_TARGET } from '@/theme/globals';
import { withOpacity } from '@/theme/colors';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

interface SeekBarProps {
  /** Current playback position, in seconds. */
  position: number;
  /** Total track duration, in seconds. */
  duration: number;
  /** Called with the new position (seconds) whenever a seek is committed. */
  onSeek: (seconds: number) => void;
}

/** Minimum seconds between drag seeks, so scrubbing does not flood the player. */
const SEEK_THRESHOLD = 0.5;
const TRACK_HEIGHT = 4;
const THUMB_SIZE = 16;
/** Seconds moved per accessibility increment/decrement action. */
const A11Y_STEP = 5;

export function SeekBar({ position, duration, onSeek }: SeekBarProps) {
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const { t } = useTranslation();

  const progress = useSharedValue(0);
  const trackWidth = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const lastSeek = useSharedValue(0);

  const ratio = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;

  const seekToRatio = (value: number, force: boolean) => {
    if (trackWidth.value <= 0 || duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, value));
    progress.value = clamped;
    const seconds = clamped * duration;
    if (force || Math.abs(seconds - lastSeek.value) >= SEEK_THRESHOLD) {
      lastSeek.value = seconds;
      onSeek(seconds);
    }
  };

  const handleDragUpdate = (x: number) => {
    seekToRatio(x / trackWidth.value, false);
  };

  const handleTap = (x: number) => {
    seekToRatio(x / trackWidth.value, true);
  };

  const handleDragEnd = () => {
    // onFinalize also fires for gestures that never activated (a plain tap),
    // which the tap handler owns — only a real drag needs finishing.
    if (!isDragging.value) return;
    isDragging.value = false;
    if (duration <= 0) return;
    const seconds = Math.max(0, Math.min(1, progress.value)) * duration;
    if (Math.abs(seconds - lastSeek.value) > 0.01) {
      lastSeek.value = seconds;
      onSeek(seconds);
    }
  };

  const handleAccessibilityAction = (event: {
    nativeEvent: { actionName: string };
  }) => {
    if (duration <= 0) return;
    if (event.nativeEvent.actionName === 'increment') {
      onSeek(Math.min(duration, position + A11Y_STEP));
    } else if (event.nativeEvent.actionName === 'decrement') {
      onSeek(Math.max(0, position - A11Y_STEP));
    }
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

  // Follow the player's position, but never fight a finger that is dragging.
  // Declared after every gesture/handler that writes these shared values and
  // before useAnimatedStyle, which satisfies react-hooks/immutability ordering.
  useEffect(() => {
    if (isDragging.value) return;
    progress.value = withTiming(ratio, { duration: 250 });
  }, [ratio, progress, isDragging]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * trackWidth.value - THUMB_SIZE / 2 },
    ],
  }));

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
        <View
          style={[
            styles.track,
            { backgroundColor: withOpacity(muted, 0.3) },
          ]}
        >
          <Animated.View
            style={[styles.fill, fillStyle, { backgroundColor: primary }]}
          />
          <Animated.View
            style={[
              styles.thumb,
              thumbStyle,
              { backgroundColor: primary, shadowColor: primary },
            ]}
          />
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
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'visible',
  },
  fill: {
    height: '100%',
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: 'absolute',
    top: -(THUMB_SIZE - TRACK_HEIGHT) / 2,
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
});
