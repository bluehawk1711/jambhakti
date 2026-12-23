import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { playbackController } from '@/lib/player/playbackController';
import { triggerHaptic } from '@/hooks/useHaptics';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useAutoExpandMiniPlayer } from '@/hooks/useAutoExpandMiniPlayer';
import { useTabBarLayout } from '@/lib/navigation/tabBarLayout';
import { router, usePathname, useSegments } from 'expo-router';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { ChevronDown, Music, Pause, Play, SkipBack, SkipForward } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useEffect, useRef, useState } from 'react';

/**
 * Extra height reserved for the floating custom tab bar when the mini player
 * is shown on a tab screen (tab bar ≈53pt + ~25pt breathing room).
 */
const TAB_BAR_OFFSET = 78;
/** Docked bar: 7pt top pad + 48pt row + 6pt bottom pad, before safe inset. */
const DOCKED_TAB_BAR_OFFSET = 61;

/** Restrained ease-out — springs on this bar read as bouncy/cheap. */
const EXPAND_EASE = { duration: 260, easing: Easing.out(Easing.cubic) };

/**
 * Routes where a floating mini player would be noise or overlap.
 *
 * `pathname === '/'` alone can't mean "splash": the Home tab also resolves to
 * `/` (the `(tabs)/(home)` groups add no path segments), which hid the mini
 * player on Home until you navigated elsewhere. Splash is distinguished by
 * its segments — Home always reports `(tabs)` first.
 */
function shouldHideOnPath(pathname: string, segments: string[]): boolean {
  if (pathname === '/' && segments[0] !== '(tabs)') return true;
  if (pathname.startsWith('/auth')) return true;
  return (
    pathname === '/onboarding' ||
    pathname === '/player' ||
    pathname === '/sheet' ||
    pathname === '/terms' ||
    pathname === '/privacy'
  );
}

export function PlayerBar() {
  const pathname = usePathname();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const track = usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null);
  const playbackState = usePlayerStore((s) => s.playback.state);
  const card = useColor('card');
  const foreground = useColor('foreground');
  // `muted` is a translucent *surface* tint (#78788033); as text it is nearly
  // invisible. Foreground-tuned `mutedForeground` is the readable equivalent.
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const { docked: dockedPreference } = useTabBarLayout();

  // Progress is a shared value, not React state: position ticks arrive ~4×/sec
  // and this bar is mounted at the root, so state here re-rendered the mini
  // player (and laid out a percentage-width fill) on every single tick.
  const progress = useSharedValue(0);
  useEffect(() => {
    const sync = () => {
      const { position, duration } = usePlayerStore.getState().playback;
      progress.value =
        duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
    };
    sync();
    return usePlayerStore.subscribe(sync);
  }, [progress]);
  const progressStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));

  const [expanded, setExpanded] = useState(false);
  const [dismissedForSession, setDismissedForSession] = useState(false);

  // Auto-extend the bar when the tab bar hides on scroll (persisted pref,
  // disabled after an explicit user click) — logic lives in the hook.
  const { notifyManualInteraction } = useAutoExpandMiniPlayer({
    expanded,
    setExpanded,
    pathname,
    track,
    // The docked bar never collapses, but tab screens still drive the floating
    // visibility signal while scrolling. Without this gate, a scroll in docked
    // mode would silently expand the bar and leak that state onto detail pages
    // (where the docked tab bar is absent).
    autoExpandEnabled: !dockedPreference,
  });

  // Expanded is a per-screen UI state: navigating (push detail, tab switch,
  // auto-advance to another track) must collapse back to the disc. Left
  // sticky, the bar renders on the new route while the collapsed disc keeps
  // opacity 0 — the "mini player icon disappeared" bug.
  // Render-phase adjust pattern (no state writes from effects).
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [prevTrack, setPrevTrack] = useState(track);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (expanded) setExpanded(false);
  }
  if (track !== prevTrack) {
    setPrevTrack(track);
    if (expanded) setExpanded(false);
  }

  const prevLoading = useRef(playbackState === 'loading');
  useEffect(() => {
    const isLoading = playbackState === 'loading';
    // playSong() enters via 'loading': that transition is a new user-initiated
    // play, so bring the mini player back if it was dismissed this session.
    // Auto-advance never passes through 'loading' — it only bumps currentIndex.
    if (isLoading && !prevLoading.current) {
      setDismissedForSession(false);
    }
    prevLoading.current = isLoading;
  }, [playbackState]);

  const expandProgress = useSharedValue(0);
  const rotate = useSharedValue(0);

  const isPlaying = playbackState === 'playing';
  const isBuffering =
    playbackState === 'buffering' || playbackState === 'loading';
  const hiddenByRoute = shouldHideOnPath(pathname, segments);
  const onTabs = segments[0] === '(tabs)' && !hiddenByRoute;
  // Docked mode keeps one conventional mini bar above the bar, always open.
  const docked = dockedPreference && onTabs;
  const showExpanded = docked || expanded;
  const bottom = docked
    ? Math.max(insets.bottom, 6) + DOCKED_TAB_BAR_OFFSET + 6
    : Math.max(insets.bottom, 8) + (onTabs ? TAB_BAR_OFFSET : 8);

  useEffect(() => {
    expandProgress.value = withTiming(showExpanded ? 1 : 0, EXPAND_EASE);
  }, [showExpanded, expandProgress]);

  useEffect(() => {
    if (!isPlaying) {
      // Pause the disc where it is instead of letting it spin on in the dark.
      cancelAnimation(rotate);
      return undefined;
    }

    // UI-thread repeat: no JS interval, no unbounded value growth, and it keeps
    // ticking at 60fps even while the JS thread is busy.
    rotate.value = withRepeat(
      withTiming(rotate.value + 360, {
        duration: 12000,
        easing: Easing.linear,
      }),
      -1,
      false
    );
    return () => cancelAnimation(rotate);
  }, [isPlaying, rotate]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: expandProgress.value,
    transform: [{ scale: 0.97 + expandProgress.value * 0.03 }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    opacity: 1 - expandProgress.value,
    transform: [{ scale: 1 - expandProgress.value * 0.15 }],
  }));

  const artStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotate.value}deg` }],
  }));

  // Bar stays dismissed for the whole session it was dismissed in; the
  // 'loading' effect above resets the dismissal on the next playSong().
  const dismissed = !docked && track != null && dismissedForSession;

  if (!track || dismissed || hiddenByRoute) return null;

  const openFullPlayer = () => {
    triggerHaptic('impact-light');
    playbackController.preservePlayingOnScreenTransition();
    router.navigate('/player');
  };

  const toggleExpanded = () => {
    triggerHaptic('impact-light');
    // Explicit user click: auto mode must not fight it (cleared on the next
    // route/track change inside the hook).
    notifyManualInteraction();
    setExpanded((v) => !v);
  };

  // Merged minimize + close: tap collapses back to the floating disc;
  // long-press dismisses it for this playback session.
  const minimize = () => {
    triggerHaptic('impact-light');
    notifyManualInteraction();
    setExpanded(false);
  };

  const dismiss = () => {
    triggerHaptic('toggle-off');
    notifyManualInteraction();
    setExpanded(false);
    setDismissedForSession(true);
  };

  // Expected gesture for a floating mini player: swipe the collapsed disc away.
  // The long-press on the chevron stays as a secondary, discoverable path.
  const dismissGesture = Gesture.Pan()
    .activeOffsetY(14)
    .onEnd((event) => {
      if (event.translationY > 40 && Math.abs(event.translationX) < 90) {
        runOnJS(dismiss)();
      }
    });

  return (
    <>
      {/* Collapsed: rotating cover-art icon (floating mode only) */}
      {!docked && (
      <GestureDetector gesture={dismissGesture}>
      <Animated.View
        entering={FadeIn.duration(220)}
        exiting={FadeOut.duration(160)}
        style={[
          styles.iconWrap,
          { bottom },
          { pointerEvents: expanded ? 'none' : 'auto' },
        ]}
      >
        <Animated.View style={iconStyle}>
          <Pressable
            onPress={toggleExpanded}
            accessibilityRole="button"
            accessibilityLabel="Expand mini player"
            style={[styles.iconButton, { backgroundColor: card, borderColor: border }]}
          >
            <Animated.View style={[styles.iconArtRotation, artStyle]}>
              {track.coverArt ? (
                <Image
                  source={{ uri: track.coverArt }}
                  style={styles.iconArt}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={[styles.iconArt, styles.iconPlaceholder]}>
                  <Music size={20} color={muted} />
                </View>
              )}
            </Animated.View>
            <View
              style={[
                styles.playDot,
                { backgroundColor: primary },
                isPlaying && styles.playDotActive,
              ]}
            />
          </Pressable>
        </Animated.View>
      </Animated.View>
      </GestureDetector>
      )}

      {/* Expanded: full mini bar */}
      <Animated.View
        style={[
          styles.bar,
          { bottom, backgroundColor: card, borderColor: border },
          containerStyle,
        ]}
        pointerEvents={showExpanded ? 'auto' : 'none'}
      >
        <Pressable
          style={styles.barPressable}
          onPress={openFullPlayer}
          accessibilityRole="button"
          accessibilityLabel="Open full player"
        >
          <View style={[styles.progressBar, { backgroundColor: 'rgba(128,128,128,0.2)' }]}>
            <Animated.View
              style={[
                styles.progressFill,
                { backgroundColor: primary },
                progressStyle,
              ]}
            />
          </View>

          <View style={styles.content}>
            <Animated.View style={artStyle}>
              {track.coverArt ? (
                <Image
                  source={{ uri: track.coverArt }}
                  style={styles.cover}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={[styles.cover, styles.coverPlaceholder]}>
                  <Music size={18} color={muted} />
                </View>
              )}
            </Animated.View>

            <View style={styles.info}>
              <Text
                variant="caption"
                numberOfLines={1}
                style={{ color: foreground, fontWeight: '600' }}
              >
                {track.title}
              </Text>
              <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
                {track.artist}
              </Text>
            </View>

            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                triggerHaptic('impact-light');
                playbackController.playPreviousTrack();
              }}
              style={styles.controlBtnGhost}
              accessibilityLabel="Previous track"
              hitSlop={4}
            >
              <SkipBack size={16} color={foreground} fill={foreground} />
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                triggerHaptic('impact-light');
                playbackController.togglePlay();
              }}
              style={[styles.controlBtn, { backgroundColor: `${primary}1A` }]}
              accessibilityLabel={
                isBuffering ? 'Loading' : isPlaying ? 'Pause' : 'Play'
              }
              accessibilityState={{ busy: isBuffering }}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color={primary} />
              ) : isPlaying ? (
                <Pause size={18} color={primary} fill={primary} />
              ) : (
                <Play size={18} color={primary} fill={primary} />
              )}
            </Pressable>

            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                triggerHaptic('impact-light');
                playbackController.playNextTrack();
              }}
              style={styles.controlBtnGhost}
              accessibilityLabel="Next track"
              hitSlop={4}
            >
              <SkipForward size={16} color={foreground} fill={foreground} />
            </Pressable>

            {/* Floating mode only: docked mode is deliberately always visible. */}
            {!docked && (
              <Pressable
                onPress={minimize}
                onLongPress={dismiss}
                delayLongPress={350}
                style={styles.controlBtnGhost}
                accessibilityLabel="Minimize mini player"
                accessibilityHint="Long press to close"
                hitSlop={8}
              >
                <ChevronDown size={18} color={muted} />
              </Pressable>
            )}
          </View>
        </Pressable>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    position: 'absolute',
    right: 16,
    zIndex: 50,
  },
  iconButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    // No drop shadow: the tinted one behind this bar read as a white halo.
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconArtRotation: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconArt: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
  },
  iconPlaceholder: {
    backgroundColor: 'rgba(128,128,128,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
    opacity: 0.9,
  },
  playDotActive: {
    opacity: 1,
  },
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 50,
  },
  barPressable: {
    width: '100%',
  },
  progressBar: {
    height: 2,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    width: '100%',
    // Scale from the left edge so the shared-value scaleX reads as a fill.
    transformOrigin: 'left',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    // Tighter gap now that the row carries prev/next too (was 10).
    gap: 8,
  },
  cover: { width: 40, height: 40, borderRadius: 10 },
  coverPlaceholder: {
    backgroundColor: 'rgba(128,128,128,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: { flex: 1, gap: 2 },
  controlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBtnGhost: {
    width: 30,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
