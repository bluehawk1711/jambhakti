import { usePlayerStore } from '@/lib/store/usePlayerStore';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { MusicList } from '@/components/MusicList';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import { api } from '@/lib/api/apiMethods';
import { adaptApiSongs } from '@/lib/api/apiAdapter';

export default function AlbumDetailScreen() {
  const { id, name, image } = useLocalSearchParams<{
    id: string;
    name: string;
    image?: string;
  }>();
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const primary = useColor('primary');
  const muted = useColor('mutedForeground');
  const { playSong } = usePlayerStore();
  const { user } = useAuthStore();

  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!id) return;
      setLoading(true);
      try {
        const raw = await api.getAlbumSongs(Number(id), 1, user?.id);
        if (!cancelled) setSongs(adaptApiSongs(raw));
      } catch {
        if (!cancelled) setSongs([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, user?.id]);

  const handlePlayAll = () => {
    if (songs.length > 0) {
      playSong(songs[0], songs);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Hero header */}
      <Animated.View entering={FadeInUp.duration(500)} style={styles.hero}>
        <LinearGradient
          colors={[`${primary}40`, `${background}00`]}
          style={StyleSheet.absoluteFill}
        />
        {image ? (
          <Image source={{ uri: image }} style={styles.heroImage} blurRadius={20} />
        ) : null}
        <View style={[styles.heroContent, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={[styles.heroLabel, { color: primary }]}>Album</Text>
          <Text style={[styles.heroTitle, { color: foreground }]} numberOfLines={2}>
            {name || 'Unknown Album'}
          </Text>
          <Text style={[styles.heroCount, { color: muted }]}>{songs.length} songs</Text>
        </View>
      </Animated.View>

      {/* Play all button */}
      {songs.length > 0 && (
        <Animated.View entering={FadeInDown.delay(150).duration(400)}>
          <TouchableOpacity style={[styles.playAllButton, { backgroundColor: primary }]} onPress={handlePlayAll}>
            <Ionicons name="play" size={20} color="#FFFFFF" />
            <Text style={styles.playAllText}>Play All</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Songs */}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <Animated.View entering={FadeInDown.delay(250).duration(400)} style={styles.list}>
          <MusicList songs={songs} showIndex showArtist />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    height: 260,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  heroImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    opacity: 0.5,
  },
  heroContent: {
    padding: 20,
    gap: 6,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: 'bold',
  },
  heroCount: {
    fontSize: 14,
  },
  playAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginVertical: 16,
    height: 52,
    borderRadius: 26,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  playAllText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flex: 1,
  },
});
