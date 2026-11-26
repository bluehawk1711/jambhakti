import { usePlayerStore } from '@/lib/store/usePlayerStore';

/**
 * Extra bottom space a scroll view needs beyond the navigator's tab bar.
 *
 * Floating: the bar is absolutely positioned over content, so lists reserve
 * the full bar + breathing room.
 * Docked: the navigator already reserves the bar's height; only the mini
 * player, which floats above it at the root, has to be cleared.
 */
export const FLOATING_TAB_CONTENT_PADDING = 140;
export const DOCKED_TAB_CONTENT_PADDING = 86;

export function useTabBarLayout() {
  const style = usePlayerStore((s) => s.settings.tabBarStyle ?? 'floating');
  const docked = style === 'docked';
  return {
    style,
    docked,
    contentBottomPadding: docked
      ? DOCKED_TAB_CONTENT_PADDING
      : FLOATING_TAB_CONTENT_PADDING,
  };
}
