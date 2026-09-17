import { addUserInteractionListener } from 'expo-widgets';
import { usePlayerStore, type RootStore } from './store/usePlayerStore';
import { playbackController } from './player/playbackController';

let nowPlayingWidget: { updateSnapshot: (props: Record<string, unknown>) => void } | null = null;
let quickPlayWidget: { updateSnapshot: (props: Record<string, unknown>) => void } | null = null;
let unsubscribe: (() => void) | null = null;

export function initWidgets() {
  try {
    const NowPlayingWidgetModule = require('@/widgets/NowPlayingWidget').default;
    const QuickPlayWidgetModule = require('@/widgets/QuickPlayWidget').default;
    nowPlayingWidget = NowPlayingWidgetModule;
    quickPlayWidget = QuickPlayWidgetModule;

    addUserInteractionListener((event) => {
      const { target } = event;

      if (target === 'toggle') {
        playbackController.togglePlay();
      } else if (target === 'next') {
        playbackController.playNextTrack();
      } else if (target === 'prev') {
        playbackController.playPreviousTrack();
      }
    });

    // Subscribe to player state changes and push to widgets
    unsubscribe = usePlayerStore.subscribe((state: RootStore) => {
      const track = state.getCurrentTrack();
      const isPlaying = state.playback.state === 'playing';
      pushToWidgets(track, isPlaying);
    });
  } catch {
    // Widgets not available (Android or web)
  }
}

export function destroyWidgets() {
  unsubscribe?.();
  unsubscribe = null;
  nowPlayingWidget = null;
  quickPlayWidget = null;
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
