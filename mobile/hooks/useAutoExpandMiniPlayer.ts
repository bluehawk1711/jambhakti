import {
  useCallback,
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { runOnJS, useAnimatedReaction } from 'react-native-reanimated';
import { useTabBarVisibility } from '@/providers/tabbar-visibility';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import type { QueueItem } from '@/lib/store/slices/queueSlice';

interface UseAutoExpandMiniPlayerParams {
  /** The mini player's visual expanded state — owned by the bar component. */
  expanded: boolean;
  setExpanded: Dispatch<SetStateAction<boolean>>;
  /** Route + track identity: manual ownership resets when either changes. */
  pathname: string;
  track: QueueItem | null;
  /** Docked mode keeps the bar expanded already; ignore floating-bar signals. */
  autoExpandEnabled?: boolean;
}

/**
 * Auto-extends the mini player when the floating tab bar collapses on
 * scroll-down (the full bar takes the tab bar's place) and collapses it back
 * together with the tab bar.
 *
 * Rules (per spec):
 *  - gated by the persisted `settings.autoExpandMiniPlayer` pref (Settings
 *    toggle); turning it off mid-session also releases an auto-extended bar;
 *  - never auto-toggles after an explicit user click — `notifyManualInteraction()`
 *    hands control to the user until the next route/track change;
 *  - only collapses what auto mode itself extended (`autoExtendedRef`).
 *
 * The tab-bar signal is mirrored from the UI thread with an
 * `useAnimatedReaction` → `runOnJS` hop — the same pattern as
 * `CollapsibleTabBarContainer`: one JS call per threshold crossing, zero
 * per-frame work while scrolling. Refs (never written during render —
 * `react-hooks/refs`) keep the handler reading fresh state without turning
 * any of this into re-renders.
 */
export function useAutoExpandMiniPlayer({
  expanded,
  setExpanded,
  pathname,
  track,
  autoExpandEnabled = true,
}: UseAutoExpandMiniPlayerParams) {
  // Pref read here so the bar only consumes the returned callback.
  // `?? true`: installs persisted before the key existed lack it (persist's
  // shallow merge replaces the whole settings object).
  const prefEnabled = usePlayerStore(
    (s) => s.settings.autoExpandMiniPlayer ?? true
  );
  const enabled = prefEnabled && autoExpandEnabled;
  const { visible: tabBarVisible } = useTabBarVisibility();

  //  - expandedRef: current visual state for the JS-side handler;
  //  - enabledRef: latest pref (the worklet must not capture a stale one);
  //  - userOwnedRef: set once the user opens/closes the bar themselves —
  //    auto mode then stays out of the way until the route/track reset;
  //  - autoExtendedRef: true only while auto mode is what extended the bar,
  //    so it collapses only what it extended itself.
  const expandedRef = useRef(expanded);
  const enabledRef = useRef(enabled);
  const userOwnedRef = useRef(false);
  const autoExtendedRef = useRef(false);

  useEffect(() => {
    expandedRef.current = expanded;
  }, [expanded]);
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);
  // Route or track change: release manual ownership (matches the bar's own
  // expanded reset for the same trigger).
  useEffect(() => {
    userOwnedRef.current = false;
    autoExtendedRef.current = false;
  }, [pathname, track]);

  const handleTabBarVisibility = useCallback(
    (hidden: boolean) => {
      if (!enabledRef.current || userOwnedRef.current) return;
      if (hidden) {
        if (!expandedRef.current) {
          autoExtendedRef.current = true;
          setExpanded(true);
        }
      } else if (autoExtendedRef.current) {
        autoExtendedRef.current = false;
        setExpanded(false);
      }
    },
    [setExpanded]
  );

  useAnimatedReaction(
    () => tabBarVisible.value < 0.5,
    (current, previous) => {
      // `previous === null` is the initial run — the bar may already be
      // hidden from an earlier screen; only real crossings steer the player.
      if (previous !== null && previous !== current) {
        runOnJS(handleTabBarVisibility)(current);
      }
    }
  );

  // Turning the pref off mid-session also releases an auto-extended bar.
  useEffect(() => {
    if (enabled || !autoExtendedRef.current) return;
    autoExtendedRef.current = false;
    setExpanded(false);
  }, [enabled, setExpanded]);

  /** Call from any explicit user open/close action (spec: never fight it). */
  const notifyManualInteraction = useCallback(() => {
    userOwnedRef.current = true;
    autoExtendedRef.current = false;
  }, []);

  return { notifyManualInteraction };
}
