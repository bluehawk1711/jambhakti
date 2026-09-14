import { addUserInteractionListener } from 'expo-widgets';
import { usePlayerStore, type RootStore } from './store/usePlayerStore';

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
      const store = usePlayerStore.getState();
      const { getAudioService } = require('@/lib/player/useAudioService');
      const audioService = getAudioService();

      if (target === 'toggle') {
        if (store.playback.state === 'playing') {
          audioService.pause();
          store.togglePlayPause();
        } else {
          audioService.play();
          store.togglePlayPause();
        }
      } else if (target === 'next') {
        store.skipToNext();
        const next = usePlayerStore.getState().getCurrentTrack();
        if (next) {
          audioService.load(next.uri);
          audioService.play();
        }
      } else if (target === 'prev') {
        store.skipToPrevious();
        const prev = usePlayerStore.getState().getCurrentTrack();
        if (prev) {
          audioService.load(prev.uri);
          audioService.play();
        }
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
