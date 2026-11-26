import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { SnapShelf } from '@/components/ui/snap-shelf';
import type { Song } from '@/types/song';

interface RecentBhajanStripProps {
  songs: Song[];
  onPlay: (song: Song, index: number) => void;
}

/** Small horizontal history — the mobile counterpart of the web recent strip. */
export function RecentBhajanStrip({ songs, onPlay }: RecentBhajanStripProps) {
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const card = useColor('card');
  const border = useColor('border');
  const { t } = useTranslation();

  if (songs.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: foreground }]}>
        {t('bhajans.recent', 'Recently played')}
      </Text>
      <SnapShelf itemWidth={116} gap={12} label={t('bhajans.recent', 'Recently played')}>
        {songs.map((song, index) => (
          <TouchableOpacity
            key={`${song.id ?? song.uri}-${index}`}
            style={[styles.card, { backgroundColor: card, borderColor: border }]}
            activeOpacity={0.8}
            onPress={() => onPlay(song, index)}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.play').replace('{name}', song.title)}
          >
            {song.coverArt ? (
              <Image
                source={{ uri: song.coverArt }}
                style={styles.art}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={120}
              />
            ) : (
              <View style={[styles.art, styles.artFallback]} />
            )}
            <Text style={[styles.title, { color: foreground }]} numberOfLines={1}>
              {song.title}
            </Text>
            <Text style={[styles.artist, { color: muted }]} numberOfLines={1}>
              {song.artist}
            </Text>
          </TouchableOpacity>
        ))}
      </SnapShelf>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 20,
    gap: 10,
  },
  heading: {
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 20,
  },
  card: {
    width: 116,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
    gap: 4,
  },
  art: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
    marginBottom: 4,
  },
  artFallback: {
    backgroundColor: 'rgba(128,128,128,0.18)',
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
  },
  artist: {
    fontSize: 11,
  },
});
