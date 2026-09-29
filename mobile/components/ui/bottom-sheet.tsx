import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  LayoutChangeEvent,
  Modal,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { RADIUS, SPACING } from '@/theme/globals';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const OPEN_DURATION = 280;
const CLOSE_DURATION = 220;

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children?: React.ReactNode;
  /** Max sheet height as a fraction of the screen (default 0.8). */
  maxHeightRatio?: number;
  style?: ViewStyle;
};

/**
 * Gesture-driven bottom sheet: slides from the bottom, drag the handle (or
 * tap the backdrop) to dismiss, rounded corners relax as it sinks. Content
 * height is measured, capped at `maxHeightRatio` of the screen.
 *
 * Rendered inside a transparent Modal so it layers above the floating tab
 * bar, portals above screen content, and the hardware back button closes it.
 * The sheet itself is adapted from the classic Reanimated bottom sheet:
 * theme tokens instead of hardcoded colors, timing curves (project rule:
 * no bouncy springs), typed animated props.
 */
export function BottomSheet({
  visible,
  onClose,
  children,
  maxHeightRatio = 0.8,
  style,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const border = useColor('border');
  const overlay = useColor('overlay');

  const maxHeight = SCREEN_HEIGHT * maxHeightRatio;

  // Shared values. translateY: 0 = fully open, sheetHeight = fully closed
  // (pushed just below the screen edge). Starts fully off-screen.
  const translateY = useSharedValue(SCREEN_HEIGHT);
  const sheetHeight = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);
  const panContext = useSharedValue({ y: 0 });

  // Controlled mount: opening mounts synchronously during render; closing
  // stays mounted until the slide-down animation finishes (runOnJS below).
  const [mounted, setMounted] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setMounted(true);
    }
  }

  // Shared-value writers are plain functions declared BEFORE the effect and
  // animated styles that read them (react-hooks/immutability ordering), and
  // the shared values are never passed as hook arguments.
  const openAnimated = () => {
    'worklet';
    translateY.value = withTiming(0, {
      duration: OPEN_DURATION,
      easing: Easing.out(Easing.cubic),
    });
    backdropOpacity.value = withTiming(1, { duration: 200 });
  };

  // Drag/time-out close finish: unmount locally AND notify the parent so its
  // `visible` state clears. Without the parent notification, a drag-dismiss
  // leaves the parent's `visible` stuck at true — reopening the same sheet
  // later never flips `visible`, so it stays closed forever.
  const handleClosed = () => {
    setMounted(false);
    onClose();
  };

  const closeAnimated = () => {
    'worklet';
    translateY.value = withTiming(
      Math.min(sheetHeight.value, maxHeight),
      { duration: CLOSE_DURATION, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(handleClosed)();
        }
      }
    );
    backdropOpacity.value = withTiming(0, { duration: 180 });
  };

  const gesture = Gesture.Pan()
    .enabled(visible)
    // Wait for a deliberate vertical move so taps and child scroll views work.
    .activeOffsetY([-10, 10])
    .onStart(() => {
      panContext.value = { y: translateY.value };
    })
    .onUpdate((event) => {
      const closed = Math.min(sheetHeight.value, maxHeight);
      translateY.value = Math.min(Math.max(panContext.value.y + event.translationY, 0), closed);
    })
    .onEnd((event) => {
      const closed = Math.min(sheetHeight.value, maxHeight);
      // Dismiss on a deliberate downward drag past two-thirds of the sheet,
      // or on a quick downward flick from anywhere.
      const draggedPastThreshold = translateY.value > (closed * 2) / 3;
      const flickedDown = event.velocityY > 1000;
      if (draggedPastThreshold || flickedDown) {
        closeAnimated();
      } else {
        openAnimated();
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    borderRadius: interpolate(
      translateY.value,
      [0, maxHeight],
      [RADIUS.xxl, RADIUS.sm],
      Extrapolation.CLAMP
    ),
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const handleMeasure = (event: LayoutChangeEvent) => {
    sheetHeight.value = event.nativeEvent.layout.height;
    // First open can race the measurement — re-run once the height is known.
    if (visible) {
      openAnimated();
    }
  };

  // Drive open/close from the controlled props. Declared after every
  // shared-value writer (react-hooks/immutability ordering). All setState
  // happens via runOnJS continuations, never synchronously in the body.
  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      openAnimated();
    } else {
      closeAnimated();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted]);

  if (!mounted) return null;

  return (
    <Modal
      transparent
      visible
      animationType='none'
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* A Modal renders into its own native view hierarchy, so it needs its
          own GestureHandlerRootView — the app-root one cannot see this
          window, and without this the drag-to-dismiss pan never fires. */}
      <GestureHandlerRootView style={styles.host}>
        <Animated.View
          onTouchStart={visible ? onClose : undefined}
          pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.backdrop, { backgroundColor: overlay }, backdropStyle]}
        />
        <GestureDetector gesture={gesture}>
          <Animated.View
            onLayout={handleMeasure}
            pointerEvents={visible ? 'auto' : 'none'}
            style={[
              styles.sheet,
              style,
              {
                backgroundColor: card,
                borderColor: border,
                maxHeight,
                paddingBottom: insets.bottom + SPACING.sm,
              },
              sheetStyle,
            ]}
          >
            <View style={[styles.handle, { backgroundColor: border }]} />
            {children}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFill,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 4,
    borderRadius: 2,
    marginTop: SPACING.sm + 2,
    marginBottom: SPACING.xs,
  },
});
