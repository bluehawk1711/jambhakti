import React, { createContext, useContext, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

type TabBarVisibilityValue = {
  /** 1 = shown, 0 = hidden. Animated on the UI thread. */
  visible: SharedValue<number>;
  show: () => void;
  hide: () => void;
};

const TabBarVisibilityContext = createContext<TabBarVisibilityValue | null>(null);

const ANIMATION = { duration: 240, easing: Easing.out(Easing.cubic) };

/**
 * Provides a UI-thread show/hide signal for the floating tab bar so any
 * screen's scroll handler can collapse it while scrolling down and restore it
 * when scrolling up — without prop drilling or JS-thread round trips.
 */
export function TabBarVisibilityProvider({ children }: { children: React.ReactNode }) {
  const visible = useSharedValue(1);

  const value: TabBarVisibilityValue = {
    visible,
    show: () => {
      'worklet';
      visible.value = withTiming(1, ANIMATION);
    },
    hide: () => {
      'worklet';
      visible.value = withTiming(0, ANIMATION);
    },
  };

  return (
    <TabBarVisibilityContext.Provider value={value}>
      {children}
    </TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility(): TabBarVisibilityValue {
  const ctx = useContext(TabBarVisibilityContext);
  if (!ctx) {
    throw new Error('useTabBarVisibility must be used inside TabBarVisibilityProvider');
  }
  return ctx;
}

type CollapsibleTabBarContainerProps = {
  children: React.ReactNode;
};

/**
 * Animated host for the floating tab bar: slides down and fades as `visible`
 * goes to 0, keeping pointer events off while hidden so content under it
 * stays tappable. Render this inside the tab navigator's `tabBar` around the
 * actual bar UI.
 */
export function CollapsibleTabBarContainer({ children }: CollapsibleTabBarContainerProps) {
  const { visible } = useTabBarVisibility();
  // pointerEvents can only be set from JSX, and reading `visible.value` there
  // runs during render — Reanimated warns on every re-render after the first
  // ("Reading from `value` during component render"). Instead, mirror the two
  // threshold crossings to React state: one state flip per show/hide, zero
  // per-frame JS work, and taps pass through as soon as the bar is hidden.
  const [hidden, setHidden] = useState(false);

  useAnimatedReaction(
    () => visible.value < 0.5,
    (current, previous) => {
      if (previous !== current) runOnJS(setHidden)(current);
    }
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - visible.value) * 130 }],
    opacity: visible.value,
  }));

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'auto'}
      style={[styles.host, animatedStyle]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: {
    width: '100%',
    // The floating bar must win the draw/touch race against in-content native
    // views. AdMob banners (native Android views with their own elevation)
    // sitting behind the bar were receiving the taps meant for a tab; a
    // matching zIndex (iOS) + elevation (Android) keeps hit-testing on top.
    zIndex: 10,
    elevation: 8,
  },
});
