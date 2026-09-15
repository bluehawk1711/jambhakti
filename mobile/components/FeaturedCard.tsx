import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { usePlayerStore, addToQueue } from '@/lib/store/usePlayerStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Song } from '@/types/song';
import { useColor } from '@/hooks/useColor';

interface FeaturedCardProps {
  title: string;
  subtitle: string;
  imageUrl?: string;
  song?: Song;
}

export function FeaturedCard({ title, subtitle, imageUrl, song }: FeaturedCardProps) {
  const { playSong } = usePlayerStore();
  const primary = useColor('primary');
  const toggleFavorite = useApiStore((s) => s.toggleFavorite);
  const userId = useAuthStore((s) => s.userId);

  const handlePlay = () => {
    if (song) {
      playSong(song);
    }
  };

  const handleToggleFavorite = () => {
    if (song && userId) {
      toggleFavorite(song, userId);
    }
  };

  const handleAddToQueue = () => {
    if (song) {
      addToQueue([song]);
      Alert.alert('Added', `"${song.title}" added to queue`);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#FF6B00', '#FF8C33', '#FFB366']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        {/* Background Image */}
        {imageUrl && (
          <Image source={{ uri: imageUrl }} style={styles.backgroundImage} />
        )}

        {/* Content */}
        <View style={styles.content}>
          <View style={styles.textContainer}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.playButton} onPress={handlePlay}>
              <Ionicons name="play" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={handleToggleFavorite}>
              <Ionicons name={song?.isFavorite ? 'heart' : 'heart-outline'} size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={handleAddToQueue}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: 'hidden',
    height: 200,
  },
  gradient: {
    flex: 1,
    position: 'relative',
  },
  backgroundImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    opacity: 0.3,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
