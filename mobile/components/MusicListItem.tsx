import { Song } from '@/types/song';
import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Check, EllipsisVertical, Music } from 'lucide-react-native';
import React, { memo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { formatTime } from '@/lib/formatTime';
import { ELEVATION } from '@/theme/globals';

export interface MusicListItemProps {
  song: Song;
  index: number;
  isSelected: boolean;
  isSelectMode: boolean;
  /** Stable list-level callbacks (song passed in) — required for React.memo to pay off. */
  onPress: (song: Song, index: number) => void;
  onLongPress: (song: Song, index: number) => void;
  onSelect: (song: Song) => void;
  onMorePress: (song: Song) => void;
  showIndex?: boolean;
  showDuration?: boolean;
  showArtist?: boolean;
  showAlbum?: boolean;
}

export const MusicListItem = memo(function MusicListItem({
  song,
  index,
  isSelected,
  isSelectMode,
  onPress,
  onLongPress,
  onSelect,
  onMorePress,
  showIndex,
  showDuration,
  showArtist,
  showAlbum,
}: MusicListItemProps) {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const { t } = useTranslation();

  const foreground = useColor('foreground');
  const card = useColor('card');
  const border = useColor('border');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const mutedForeground = useColor('mutedForeground');

  // Primitive selectors: re-render this row only when ITS current-track flag
  // or the playback phase changes — never on the 4×/sec position ticks.
  // `!!song.id` keeps id-less rows from matching each other (undefined === undefined).
  const isCurrent = usePlayerStore(
    (s) => !!song.id && s.queue.tracks[s.queue.currentIndex]?.id === song.id
  );
  const playbackState = usePlayerStore((s) => s.playback.state);
  const showSpinner =
    isCurrent && (playbackState === 'loading' || playbackState === 'buffering');

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[
          styles.itemContainer,
          // Card surface: rows used to sit transparently on the page
          // background — in light mode (white-on-paper) they had no
          // separation or depth at all.
          { backgroundColor: isSelected ? primary + '10' : card, borderColor: border },
          ELEVATION.low,
        ]}
        onPress={() => onPress(song, index)}
        onLongPress={() => onLongPress(song, index)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`${song.title}, ${song.artist}`}
        accessibilityState={{ selected: isSelected, busy: showSpinner }}
      >
        {isSelectMode && (
          <TouchableOpacity
            onPress={() => onSelect(song)}
            style={styles.checkbox}
            accessibilityRole="checkbox"
            accessibilityLabel={song.title}
            accessibilityState={{ checked: isSelected }}
          >
            <View
              style={[
                styles.checkboxInner,
                {
                  borderColor: isSelected ? primary : mutedForeground,
                  backgroundColor: isSelected ? primary : 'transparent',
                },
              ]}
            >
              {isSelected && <Check size={12} color={primaryForeground} strokeWidth={3} />}
            </View>
          </TouchableOpacity>
        )}

        {showIndex && !isSelectMode ? (
          <Text style={[styles.index, { color: mutedForeground }]}>{index + 1}</Text>
        ) : null}

        <View style={styles.albumArtContainer}>
          {song.coverArt ? (
            <View style={styles.albumArt}>
              <Image
                source={{ uri: song.coverArt }}
                style={styles.albumArtImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={song.id ?? song.uri}
                transition={120}
              />
            </View>
          ) : (
            <View style={[styles.albumArt, { backgroundColor: card, alignItems: 'center', justifyContent: 'center' }]}>
              <Music size={20} color={mutedForeground} />
            </View>
          )}
        </View>

        <View style={styles.songInfo}>
          <Text
            style={[styles.songTitle, { color: isCurrent ? primary : foreground }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.4}
          >
            {song.title}
          </Text>
          <View style={styles.songMeta}>
            {showArtist && (
              <Text
                style={[styles.songArtist, { color: mutedForeground }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
              >
                {song.artist}
              </Text>
            )}
            {showAlbum && song.album && (
              <Text style={[styles.songAlbum, { color: mutedForeground }]} numberOfLines={1}>
                {' '}{song.album}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.rightSection}>
          {showSpinner ? (
            <ActivityIndicator size="small" color={primary} />
          ) : showDuration && song.duration ? (
            <Text style={[styles.duration, { color: mutedForeground }]}>
              {formatTime(song.duration)}
            </Text>
          ) : null}
          <TouchableOpacity
            style={styles.moreButton}
            onPress={() => onMorePress(song)}
            accessibilityRole="button"
            accessibilityLabel={`${t('musicList.more')}: ${song.title}`}
            hitSlop={8}
          >
            <EllipsisVertical size={16} color={mutedForeground} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    marginHorizontal: 12,
    marginVertical: 4,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  checkbox: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  checkboxInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  index: { width: 24, textAlign: 'center', fontSize: 14 },
  albumArtContainer: { width: 48, height: 48 },
  albumArt: { width: 48, height: 48, borderRadius: 8, overflow: 'hidden' },
  albumArtImage: { width: '100%', height: '100%' },
  songInfo: { flex: 1, gap: 2 },
  songTitle: { fontSize: 15, fontWeight: '500' },
  songMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  songArtist: { fontSize: 13 },
  songAlbum: { fontSize: 12 },
  rightSection: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duration: { fontSize: 12 },
  moreButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
