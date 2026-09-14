import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { MusicList } from '@/components/MusicList';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { api } from '@/lib/api/apiMethods';
import type { ApiArtist } from '@/types/api';

const { width } = Dimensions.get('window');
const CARD_GAP = 16;
const CARD_WIDTH = (width - 40 - CARD_GAP) / 2;

export default function ArtistsScreen() {
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const [artists, setArtists] = useState<ApiArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getArtists(1);
        if (!cancelled) setArtists(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load artists');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const renderArtist = ({ item, index }: { item: ApiArtist; index: number }) => (
    <TouchableOpacity
      style={[styles.artistCard, { width: CARD_WIDTH }]}
      onPress={() => router.push({ pathname: '/artist/[name]', params: { name: item.artist_name } })}
      activeOpacity={0.8}
    >
      <View style={[styles.artistImageContainer, { backgroundColor: card, borderColor: border }]}>
        {item.artist_image ? (
          <Animated.Image source={{ uri: item.artist_image }} style={styles.artistImage} />
        ) : (
          <LinearGradient colors={[primary, `${primary}CC`]} style={styles.artistImage}>
            <Ionicons name="person" size={36} color="#FFFFFF" />
          </LinearGradient>
        )}
        <View style={[styles.artistBadge, { backgroundColor: primary }]}>
          <Ionicons name="person" size={12} color="#FFFFFF" />
        </View>
      </View>
      <Text style={[styles.artistName, { color: foreground }]} numberOfLines={1}>
        {item.artist_name}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerLabel, { color: muted }]}>Browse</Text>
          <Text style={[styles.headerTitle, { color: foreground }]}>Artists</Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="mic" size={24} color={primary} />
        </View>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[styles.loadingText, { color: muted }]}>Loading artists...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={muted} />
          <Text style={[styles.errorText, { color: muted }]}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={artists}
          keyExtractor={(item) => `artist_${item.id}`}
          renderItem={renderArtist}
          numColumns={2}
          columnWrapperStyle={styles.column}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="mic-outline" size={48} color={muted} />
              <Text style={[styles.emptyText, { color: muted }]}>No artists found</Text>
            </View>
          }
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
  headerIcon: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14 },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 40 },
  errorText: { fontSize: 14, textAlign: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 120 },
  column: { gap: CARD_GAP, marginBottom: CARD_GAP },
  artistCard: { alignSelf: 'flex-start' },
  artistImageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  artistImage: { width: '100%', height: '100%' },
  artistBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistName: { marginTop: 10, fontSize: 15, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 12 },
  emptyText: { fontSize: 15 },
});
