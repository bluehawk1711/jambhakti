import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Music } from 'lucide-react-native';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useToggleFavorite } from '@/lib/api/queries';
import type { Song } from '@/types/song';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { playbackController } from '@/lib/player/playbackController';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { triggerHaptic } from '@/hooks/useHaptics';
import { useTranslation } from '@/lib/i18n';
import { SPACING } from '@/theme/globals';
import { formatTime } from '@/lib/formatTime';
import { LyricsDisplay } from '@/components/LyricsDisplay';
import { LyricsPreview } from '@/components/player/LyricsPreview';
import { WaveformSeekBar } from '@/components/player/WaveformSeekBar';
import { PlayerBackground } from '@/components/player/PlayerBackground';
import { PlayerHeader } from '@/components/player/PlayerHeader';
import { ArtworkDisc } from '@/components/player/ArtworkDisc';
import { ControlRow } from '@/components/player/ControlRow';
import { BottomActions } from '@/components/player/BottomActions';
import { PlaybackSheets } from '@/components/player/PlaybackSheets';
import { OfflineDownloadButton } from '@/components/OfflineDownloadButton';
import { useAdMob } from '@/providers/admob-provider';

/**
 * Mockup-style full player: circular artwork floating over a blurred,
 * dimmed square of itself, inline lyrics preview (only when lyrics exist),
 * animated waveform seek bar, and the mockup's 5-button row — shuffle ·
 * prev · PLAY · next · repeat. Lyrics, speed, queue and share stay reachable
 * below. Shuffle/repeat are mutually exclusive (enforced by the store) and
 * confirm with a bottom-positioned toast.
 *
 * Sections live in `components/player/*` (header, halo, disc, controls,
 * bottom actions, option sheets, error card) — this file is the shell.
 */
export default function PlayerScreen() {
  const { fromSharedSong } = useLocalSearchParams<{ fromSharedSong?: string }>();
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const { t } = useTranslation();

  const track = usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null);
  const playbackState = usePlayerStore((s) => s.playback.state);
  const position = usePlayerStore((s) => s.playback.position);
  const duration = usePlayerStore((s) => s.playback.duration);
  const rate = usePlayerStore((s) => s.playback.rate);
  const toggleFavorite = useToggleFavorite();
  const userId = useAuthStore((s) => s.userId);
  const {
    showPlayerInterstitial,
    isInterstitialReady,
    interstitialEnabled,
  } = useAdMob();
  const isFocused = useIsFocused();
  const playerAdAttemptedRef = useRef(false);

  const [showLyrics, setShowLyrics] = useState(false);
  const [speedSheetVisible, setSpeedSheetVisible] = useState(false);

  const hasLyrics = !!(track?.lyrics && track.lyrics.trim().length > 0);

  useEffect(() => {
    if (!isFocused) {
      playerAdAttemptedRef.current = false;
      return;
    }
    if (
      playerAdAttemptedRef.current ||
      !track ||
      !interstitialEnabled ||
      !isInterstitialReady
    ) {
      return;
    }
    playerAdAttemptedRef.current = true;
    showPlayerInterstitial();
  }, [
    isFocused,
    track?.id,
    interstitialEnabled,
    isInterstitialReady,
    showPlayerInterstitial,
  ]);

  const handlePlayPause = () => {
    triggerHaptic('impact-light');
    playbackController.togglePlay();
  };

  const handleNext = () => {
    triggerHaptic('impact-light');
    playbackController.playNextTrack();
  };

  const handlePrevious = () => {
    triggerHaptic('impact-light');
    playbackController.playPreviousTrack();
  };

  const handleToggleFavorite = () => {
    const current = usePlayerStore.getState().getCurrentTrack();
    if (current && userId) {
      // Optimistic — cache flips instantly, rolls back on failure.
      toggleFavorite.mutate(current as Song);
    }
  };

  const handleSeek = (seconds: number) => playbackController.seekTo(seconds);

  // Shared-song links open the player on top of the link handler — close to home.
  const handleClose = () => {
    if (!fromSharedSong && router.canGoBack()) router.back();
    else router.replace('/(tabs)/(home)');
  };

  if (!track) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
        <PlayerHeader
          isFavorite={false}
          onClose={handleClose}
          onToggleFavorite={handleToggleFavorite}
        />
        <View style={styles.emptyContainer}>
          <Music size={48} color={muted} />
          <Text variant="caption" style={{ color: muted, marginTop: SPACING.md }}>
            {t('player.empty')}
          </Text>
        </View>
      </View>
    );
  }

  const isPlaying = playbackState === 'playing';
  const isBuffering = playbackState === 'buffering' || playbackState === 'loading';

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      <PlayerBackground coverArt={track.coverArt} />

      <PlayerHeader
        isFavorite={!!track.isFavorite}
        onClose={handleClose}
        onToggleFavorite={handleToggleFavorite}
        downloadAction={<OfflineDownloadButton song={track} layout="icon" />}
      />

      {/* Scrollable stack: on short screens / with lyrics + error card the
          controls stay reachable by scrolling instead of clipping. */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ArtworkDisc coverArt={track.coverArt} isPlaying={isPlaying} />

        <View style={styles.songInfo}>
          <Text
            variant="title"
            numberOfLines={1}
            style={{
              color: foreground,
              fontWeight: '800',
              textAlign: 'center',
              letterSpacing: -0.4,
            }}
          >
            {track.title}
          </Text>
          <Text
            variant="caption"
            numberOfLines={1}
            style={{
              color: muted,
              textAlign: 'center',
              marginTop: SPACING.sm,
              fontSize: 15,
              fontWeight: '500',
              letterSpacing: 0.2,
            }}
          >
            {track.artist}
          </Text>
        </View>

        {/* Inline lyrics preview — only when the track has lyrics */}
        {hasLyrics && (
          <LyricsPreview lyrics={track.lyrics ?? ''} onPress={() => setShowLyrics(true)} />
        )}

        <View style={styles.progressContainer}>
          <WaveformSeekBar
            position={position}
            duration={duration}
            onSeek={handleSeek}
            isPlaying={isPlaying}
          />
          <View style={styles.timeContainer}>
            <Text variant="caption" style={[styles.timeText, { color: muted }]}>
              {formatTime(position)}
            </Text>
            <Text variant="caption" style={[styles.timeText, { color: muted }]}>
              {duration > 0
                ? `-${formatTime(Math.max(0, duration - position))}`
                : ''}
            </Text>
          </View>
        </View>

        <ControlRow
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          onPlayPause={handlePlayPause}
          onPrevious={handlePrevious}
          onNext={handleNext}
        />

        <BottomActions
          rate={rate}
          hasLyrics={hasLyrics}
          trackTitle={track.title}
          trackArtist={track.artist}
          trackApiId={track.apiId}
          onSpeedPress={() => setSpeedSheetVisible(true)}
          onLyricsPress={() => setShowLyrics(true)}
        />
      </ScrollView>

      <LyricsDisplay
        song={track}
        visible={showLyrics}
        onClose={() => setShowLyrics(false)}
      />

      <PlaybackSheets
        speedVisible={speedSheetVisible}
        onCloseSpeed={() => setSpeedSheetVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  content: {
    // grow (not flex): centers a short stack, overflows into scroll on
    // small screens or when lyrics/error cards push the controls down.
    flexGrow: 1,
    justifyContent: 'center',
  },
  songInfo: {
    alignItems: 'center',
    paddingHorizontal: SPACING.xl + SPACING.sm,
  },
  progressContainer: {
    paddingHorizontal: 30,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    width: '100%',
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
    paddingHorizontal: 4,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
});
