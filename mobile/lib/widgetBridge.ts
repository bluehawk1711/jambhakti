import { addUserInteractionListener } from 'expo-widgets';
import { router } from 'expo-router';
import { usePlayerStore, type RootStore } from './store/usePlayerStore';
import { playbackController } from './player/playbackController';

let nowPlayingWidget: { updateSnapshot: (props: Record<string, unknown>) => void } | null = null;
let quickPlayWidget: { updateSnapshot: (props: Record<string, unknown>) => void } | null = null;
let unsubscribe: (() => void) | null = null;
let interactionSubscription: { remove(): void } | null = null;

export function initWidgets() {
  destroyWidgets();
  try {
    // Lazy on purpose: the widget modules only resolve on platforms/builds that
    // support them, and the whole block is already guarded by try/catch.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const NowPlayingWidgetModule = require('@/widgets/NowPlayingWidget').default;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const QuickPlayWidgetModule = require('@/widgets/QuickPlayWidget').default;
    nowPlayingWidget = NowPlayingWidgetModule;
    quickPlayWidget = QuickPlayWidgetModule;

    interactionSubscription = addUserInteractionListener((event) => {
      const { target } = event;

      if (target === 'toggle') {
        playbackController.togglePlay();
      } else if (target === 'next') {
        playbackController.playNextTrack();
      } else if (target === 'prev') {
        playbackController.playPreviousTrack();
      } else if (target === 'openFavorites') {
        // QuickPlay's "Play Favorites" — land the user on the favorites list
        // (building a favorites queue needs the fetched list, so the screen
        // does the picking; widgets can't fetch).
        try {
          router.push('/favorites');
        } catch {
          // Navigation not mounted yet (cold start race) — drop the tap.
        }
      }
    });

    // Push the CURRENT state immediately: without this, widgets keep the last
    // snapshot (possibly from a previous session) until playback first changes.
    pushCurrentState();
    unsubscribe = usePlayerStore.subscribe((state: RootStore) => {
      pushToWidgets(state.getCurrentTrack(), state.playback.state === 'playing');
    });
  } catch {
    destroyWidgets();
    // Widgets not available (Android or web)
  }
}

export function destroyWidgets() {
  interactionSubscription?.remove();
  interactionSubscription = null;
  unsubscribe?.();
  unsubscribe = null;
  nowPlayingWidget = null;
  quickPlayWidget = null;
}

function pushCurrentState() {
  const state = usePlayerStore.getState();
  pushToWidgets(state.getCurrentTrack(), state.playback.state === 'playing');
}

function pushToWidgets(
  track: { title: string; artist: string; coverArt?: string } | null,
  isPlaying: boolean
) {
  try {
    if (nowPlayingWidget) {
      nowPlayingWidget.updateSnapshot({
        title: track?.title || '',
        artist: track?.artist || '',
        artworkUrl: track?.coverArt || '',
        isPlaying,
      });
    }
    if (quickPlayWidget) {
      quickPlayWidget.updateSnapshot({
        isPlaying,
        recentTrack: track?.title || '',
        recentArtist: track?.artist || '',
      });
    }
  } catch {
    // Widget update failed silently
  }
}
