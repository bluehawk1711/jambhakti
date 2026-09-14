import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColor } from '@/hooks/useColor';
import type { Song } from '@/types/song';

interface LyricsDisplayProps {
  song: Song;
  visible: boolean;
  onClose: () => void;
}

export function LyricsDisplay({ song, visible, onClose }: LyricsDisplayProps) {
  const insets = useSafeAreaInsets();
  const background = useColor('background');
  const foreground = useColor('foreground');
  const card = useColor('card');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const border = useColor('border');

  const lyrics = song.lyrics || '';
  const hasLyrics = lyrics.trim().length > 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: background, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.headerLabel, { color: muted }]}>Now Playing</Text>
            <Text style={[styles.headerTitle, { color: foreground }]} numberOfLines={1}>
              {song.title}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: card, borderColor: border }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={22} color={foreground} />
          </TouchableOpacity>
        </View>

        {/* Lyrics Content */}
        {hasLyrics ? (
          <ScrollView
            style={styles.lyricsScroll}
            contentContainerStyle={styles.lyricsContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.lyricsText, { color: foreground }]}>{lyrics}</Text>
          </ScrollView>
        ) : (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconWrap, { backgroundColor: card, borderColor: `${primary}40` }]}>
              <Ionicons name="document-text-outline" size={48} color={primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: foreground }]}>No lyrics available</Text>
            <Text style={[styles.emptyText, { color: muted }]}>
              Lyrics for this song are not available yet
            </Text>
          </View>
        )}
      </View>
    </Modal>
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
  headerLeft: { flex: 1, marginRight: 12 },
  headerLabel: { fontSize: 12, fontWeight: '500' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', marginTop: 2 },
  closeButton: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  lyricsScroll: { flex: 1 },
  lyricsContent: {
    paddingHorizontal: 24,
    paddingBottom: 100,
  },
  lyricsText: {
    fontSize: 16,
    lineHeight: 28,
    fontWeight: '400',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
