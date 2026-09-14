import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { getRecentPlays, clearRecentPlays } from '@/lib/db/database';
import { MusicList } from '@/components/MusicList';

export default function RecentScreen() {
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
  const [refreshing, setRefreshing] = useState(false);
  const { playSong } = usePlayerStore();

  const loadRecent = useCallback(async () => {
    try {
      const data = await getRecentPlays(50);
      setSongs(data);
    } catch {
      setSongs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadRecent();
    setRefreshing(false);
  }, [loadRecent]);

  const handleClear = async () => {
    await clearRecentPlays();
    setSongs([]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerLabel, { color: muted }]}>History</Text>
          <Text style={[styles.headerTitle, { color: foreground }]}>Recent Plays</Text>
        </View>
        <View style={styles.headerRight}>
          {songs.length > 0 && (
            <TouchableOpacity onPress={handleClear} style={[styles.clearButton, { backgroundColor: `${destructive}20` }]}>
              <Ionicons name="trash-outline" size={18} color={destructive} />
            </TouchableOpacity>
          )}
          <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
            <Ionicons name="time" size={24} color={primary} />
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading history...</Text>
        </View>
      ) : songs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
            <Ionicons name="time-outline" size={56} color={primary} />
          </View>
          <Text style={[styles.emptyTitle, { color: foreground }]}>No recent plays</Text>
          <Text style={[styles.emptyText, { color: muted }]}>
            Songs you play will appear here
          </Text>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerLabel: { fontSize: 13, fontWeight: '500' },
  headerTitle: { fontSize: 30, fontWeight: 'bold' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearButton: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  headerIcon: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  emptyContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 12, paddingHorizontal: 40, paddingBottom: 80,
  },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
