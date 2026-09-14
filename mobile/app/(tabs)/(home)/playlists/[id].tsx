import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { MusicList } from '@/components/MusicList';
import {
  getPlaylistSongs,
  deletePlaylist,
  removeSongFromPlaylist,
} from '@/lib/db/database';

export default function PlaylistDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');
  const destructive = useColor('destructive');

  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const { playSong } = usePlayerStore();

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await getPlaylistSongs(id);
        if (!cancelled) setSongs(data);
      } catch {
        if (!cancelled) setSongs([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const handlePlayAll = () => {
    if (songs.length > 0) {
      playSong(songs[0], songs);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    await deletePlaylist(id);
    router.back();
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={26} color={foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: foreground }]} numberOfLines={1}>
          {name || 'Playlist'}
        </Text>
        <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
          <Ionicons name="trash-outline" size={20} color={destructive} />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.stats}>
        <Text style={[styles.statsText, { color: muted }]}>{songs.length} songs</Text>
      </View>

      {/* Play All */}
      {songs.length > 0 && (
        <TouchableOpacity style={[styles.playAllButton, { backgroundColor: primary }]} onPress={handlePlayAll}>
          <Ionicons name="play" size={18} color="#FFFFFF" />
          <Text style={styles.playAllText}>Play All</Text>
        </TouchableOpacity>
      )}

      {/* Songs */}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <MusicList
          songs={songs}
          showIndex
          showDuration={false}
          showArtist
          contentContainerStyle={{ paddingBottom: 120 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: 'bold' },
  deleteButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  stats: { paddingHorizontal: 20, paddingBottom: 12 },
  statsText: { fontSize: 13, fontWeight: '500' },
  playAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 16,
    height: 48,
    borderRadius: 24,
  },
  playAllText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
