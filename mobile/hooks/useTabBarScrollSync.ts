import { useSharedValue } from 'react-native-reanimated';
import { useTabBarVisibility } from '@/providers/tabbar-visibility';

const DIRECTION_THRESHOLD = 12;
/** Below this offset the bar always stays visible (top of lists). */
const TOP_OFFSET = 24;

type ScrollOffsetEvent = { contentOffset: { y: number } };

/**
 * Scroll sync for the collapsible tab bar. Pass the returned worklet to the
 * screen's scroll container via `onScrollHandler` (ParallaxScrollView) or
 * inside your own `useAnimatedScrollHandler`:
 *
 *   const { onScrollWorklet } = useTabBarScrollSync();
 *   <ParallaxScrollView onScrollHandler={onScrollWorklet} ...>
 *
 * The bar hides while scrolling down, reappears when scrolling up, and always
 * returns at the top of a list. The whole chain runs on the UI thread — no
 * JS re-renders while scrolling.
 */
export function useTabBarScrollSync() {
  const { visible, show, hide } = useTabBarVisibility();
  const lastOffset = useSharedValue(0);

  const onScrollWorklet = (event: ScrollOffsetEvent) => {
    'worklet';
    const y = event.contentOffset.y;
    const diff = y - lastOffset.value;
    lastOffset.value = y;

    if (y <= TOP_OFFSET) {
      if (visible.value !== 1) show();
      return;
    }
    // Only decisive direction moves flip the bar — jitter stays ignored.
    if (diff > DIRECTION_THRESHOLD && visible.value !== 0) {
      hide();
    } else if (diff < -DIRECTION_THRESHOLD && visible.value !== 1) {
      show();
    }
  };

  return { onScrollWorklet };
}
