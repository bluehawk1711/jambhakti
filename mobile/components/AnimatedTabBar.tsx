import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { CollapsibleTabBarContainer, useTabBarVisibility } from '@/providers/tabbar-visibility';
import { Disc, Home, Library, User, type LucideIcon } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type TabRouteLike = { key: string; name: string };

type BottomTabBarProps = {
  state: { index: number; routes: readonly TabRouteLike[] };
  navigation: {
    emit: (event: {
      type: 'tabPress';
      target?: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
};

const TAB_ICONS: Record<string, LucideIcon> = {
  '(home)': Home,
  albums: Disc,
  library: Library,
  profile: User,
};

const VISIBLE_TABS = ['(home)', 'albums', 'library', 'profile'];

/** Horizontal gap between the sliding pill and its slot. */
const PILL_INSET = 3;
/** Horizontal padding of the bar's inner row (kept in sync with styles). */
const INNER_PADDING = 6;
/** Single, restrained easing for the pill — springs read as bouncy here. */
const PILL_ANIMATION = {
  duration: 280,
  easing: Easing.out(Easing.cubic),
};

/**
 * Mockup-style tab bar: a floating rounded bar with icon + title items. The
 * focused item sits on a filled accent pill that *slides* between slots when a
 * different tab is tapped, instead of popping in place.
 */
function TabItem({
  name,
  focused,
  label,
  onPress,
}: {
  name: string;
  focused: boolean;
  label: string;
  onPress: () => void;
}) {
  const primaryFg = useColor('primaryForeground');
  const muted = useColor('mutedForeground');
  const pressed = useSharedValue(0);

  useEffect(() => {
    pressed.value = withTiming(focused ? 1 : 0, { duration: 200 });
  }, [focused, pressed]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    // Focused item settles at full size; unfocused ones sit slightly smaller.
    transform: [{ scale: 0.96 + pressed.value * 0.04 }],
  }));

  const Icon = TAB_ICONS[name] ?? TAB_ICONS['(home)'];
  const tint = focused ? primaryFg : muted;

  return (
    <TouchableOpacity
      style={styles.item}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      activeOpacity={0.8}
    >
      <Animated.View style={[styles.itemInner, iconWrapStyle]}>
        <Icon size={21} strokeWidth={focused ? 2.4 : 1.9} color={tint} />
        <Animated.Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          style={[
            styles.label,
            { color: tint, fontWeight: focused ? '700' : '500' },
          ]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function tabLabel(routeName: string, t: (key: string) => string): string {
  switch (routeName) {
    case '(home)':
      return t('tab.home');
    case 'albums':
      return t('tab.albums');
    case 'library':
      return t('tab.library');
    case 'profile':
      return t('tab.profile');
    default:
      return routeName;
  }
}

/**
 * Conventional docked bar: full-width, sits in the navigator's bottom slot,
 * never floats over content. The mini player is rendered above it by
 * PlayerBar and remains visible while scrolling.
 */
function DockedTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const { t } = useTranslation();

  const visibleRoutes = state.routes.filter((r) => VISIBLE_TABS.includes(r.name));

  return (
    <View
      style={[
        styles.dockedBar,
        {
          backgroundColor: card,
          borderTopColor: border,
          paddingBottom: Math.max(insets.bottom, 6),
        },
      ]}
    >
      {visibleRoutes.map((route) => {
        const tabIndex = state.routes.findIndex((r) => r.key === route.key);
        const focused = state.index === tabIndex;
        const Icon = TAB_ICONS[route.name] ?? TAB_ICONS['(home)'];
        const label = tabLabel(route.name, t);
        return (
          <TouchableOpacity
            key={route.key}
            style={styles.dockedItem}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                triggerHaptic('selection');
                navigation.navigate(route.name);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            activeOpacity={0.75}
          >
            <Icon
              size={22}
              strokeWidth={focused ? 2.4 : 1.8}
              color={focused ? primary : muted}
            />
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={[
                styles.dockedLabel,
                { color: focused ? primary : muted, fontWeight: focused ? '700' : '500' },
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Switches between the existing floating pill and the docked experimental bar. */
export function AnimatedTabBar(props: BottomTabBarProps) {
  const tabBarStyle = usePlayerStore((s) => s.settings.tabBarStyle ?? 'floating');
  return tabBarStyle === 'docked' ? (
    <DockedTabBar {...props} />
  ) : (
    <FloatingTabBar {...props} />
  );
}

function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const card = useColor('card');
  const primary = useColor('primary');
  const { t } = useTranslation();

  const [innerWidth, setInnerWidth] = useState(0);
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const laidOutOnce = useRef(false);
  const pillAsserted = useRef(false);
  // Switching tabs always restores the bar — a screen that hid it mid-scroll
  // must not leave the next screen without navigation. Keyed on the visible
  // focused route (not state.index): returning from a pushed detail screen
  // (album/artist) lands back on the same index, so only the route-key
  // transition (undefined → key) catches the pop and re-shows the bar.
  const { show } = useTabBarVisibility();

  const labelFor = (routeName: string): string => tabLabel(routeName, t);

  const visibleRoutes = state.routes.filter((r) => VISIBLE_TABS.includes(r.name));
  const visibleIndex = visibleRoutes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const currentVisibleKey =
    visibleIndex >= 0 ? visibleRoutes[visibleIndex]?.key ?? null : null;
  useEffect(() => {
    show();
  }, [currentVisibleKey, show]);
  const contentWidth = innerWidth > 0 ? innerWidth - INNER_PADDING * 2 : 0
  const slotWidth = visibleRoutes.length > 0 && contentWidth > 0 ? contentWidth / visibleRoutes.length : 0
  const targetX =
    slotWidth > 0
      ? INNER_PADDING + (visibleIndex < 0 ? 0 : visibleIndex) * slotWidth + PILL_INSET
      : 0
  const targetWidth = slotWidth > 0 ? Math.max(slotWidth - PILL_INSET * 2, 0) : 0

  // Place the pill the instant the bar reports its width — waiting for the
  // state→effect round-trip left the pill at 0×0 on cold open (it only started
  // moving after the first tab switch).
  const handleBarLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width
    if (w > 0) setInnerWidth(w)
    const slots = visibleRoutes.length
    if (w <= 0 || slots <= 0) return
    const sw = (w - INNER_PADDING * 2) / slots
    const idx = visibleIndex < 0 ? 0 : visibleIndex
    pillX.value = INNER_PADDING + idx * sw + PILL_INSET
    pillWidth.value = Math.max(sw - PILL_INSET * 2, 0)
    laidOutOnce.current = true
  }

  // Sliding background: move the pill to the focused slot. The first layout
  // jump is instant (no animation from a cold zero), later taps ease over.
  useEffect(() => {
    if (slotWidth <= 0) return
    if (!laidOutOnce.current) {
      laidOutOnce.current = true
      pillX.value = targetX
      pillWidth.value = targetWidth
      return
    }
    if (!pillAsserted.current) {
      // Re-assert once after the first layout render: a cold-start assignment
      // can land before the UI view exists, which hid the pill until the next
      // tab switch re-animated it.
      pillAsserted.current = true
      pillX.value = targetX
      pillWidth.value = targetWidth
      return
    }
    pillX.value = withTiming(targetX, PILL_ANIMATION)
    pillWidth.value = withTiming(targetWidth, PILL_ANIMATION)
  }, [slotWidth, visibleIndex, pillX, pillWidth, targetX, targetWidth])

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
    width: pillWidth.value,
  }));

  return (
    // Collapsible host: screens drive `visible` through useTabBarScrollSync,
    // so the bar slides away on scroll down and returns on scroll up.
    <CollapsibleTabBarContainer>
      <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View
          style={[
            styles.bar,
            {
              backgroundColor: card,
            },
          ]}
        >
        <View
          style={[
            styles.barInner,
            { backgroundColor: card },
          ]}
          onLayout={handleBarLayout}
        >
          {/* One background pill shared by all tabs — slides on switch.
              Hidden while a non-visible route is focused (favorites/search):
              otherwise the pill parks on the Home slot with nothing on it. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              { backgroundColor: primary, opacity: visibleIndex < 0 ? 0 : 1 },
              pillStyle,
            ]}
          />
          {visibleRoutes.map((route) => {
            const tabIndex = state.routes.findIndex((r) => r.key === route.key);
            const focused = state.index === tabIndex;
            return (
              <TabItem
                key={route.key}
                name={route.name}
                focused={focused}
                label={labelFor(route.name)}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    triggerHaptic('selection');
                    navigation.navigate(route.name);
                  }
                }}
              />
            );
          })}
          </View>
        </View>
      </View>
    </CollapsibleTabBarContainer>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
    backgroundColor: 'transparent',
  },
  bar: {
    borderRadius: 28,
    overflow: 'hidden',
    // No border/blur/shadow: the hairline outline and the light-material
    // BlurView both read as a white halo around the bar.
  },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  pill: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 0,
    borderRadius: 20,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  itemInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    // 10px clipped at large accessibility sizes; 11 is the legibility floor.
    fontSize: 11,
    letterSpacing: 0.1,
  },
  dockedBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 7,
  },
  dockedItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dockedLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
});
