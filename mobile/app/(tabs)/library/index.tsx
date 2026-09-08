import { MusicList } from '@/components/MusicList';
import { CustomTabBar } from '@/components/CustomTabBar';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LIBRARY_TABS = ['All', 'Playlists', 'Liked Songs', 'Downloads'];

const MOCK_SONGS: Song[] = [
  {
    id: '1',
    title: 'Starlit Reverie',
    artist: 'Budarti x Lil magrib',
    album: 'Dreamscapes',
    duration: 188,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
  },
  {
    id: '2',
    title: 'Midnight Confessions',
    artist: 'Alexiao',
    album: 'Night Vibes',
    duration: 214,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=400',
  },
  {
    id: '3',
    title: 'Lost in the Echo',
    artist: 'Alexiao',
    album: 'Echoes',
    duration: 196,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400',
  },
  {
    id: '4',
    title: 'Letters I Never Sent',
    artist: 'Alexiao',
    album: 'Unsent',
    duration: 232,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400',
  },
  {
    id: '5',
    title: 'Breaking the Silence',
    artist: 'Alexiao',
    album: 'Silence',
    duration: 178,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
  },
  {
    id: '6',
    title: 'Tears on the Vinyl',
    artist: 'Alexiao',
    album: 'Vinyl Dreams',
    duration: 245,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=400',
  },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState(0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Background */}
      <View style={styles.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Music</Text>
        <TouchableOpacity style={styles.menuButton}>
          <Ionicons name="ellipsis-horizontal" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsContainer}
      >
        {LIBRARY_TABS.map((tab, index) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, index === selectedTab && styles.tabSelected]}
            onPress={() => setSelectedTab(index)}
          >
            <Text
              style={[styles.tabText, index === selectedTab && styles.tabTextSelected]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>156</Text>
          <Text style={styles.statLabel}>Songs</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>12</Text>
          <Text style={styles.statLabel}>Playlists</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>89</Text>
          <Text style={styles.statLabel}>Liked</Text>
        </View>
      </View>

      {/* Song List */}
      <MusicList
        songs={MOCK_SONGS}
        showIndex={false}
        showDuration={true}
        showArtist={true}
        contentContainerStyle={styles.listContent}
      />

      {/* Custom Tab Bar */}
      <CustomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  background: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#1A1A1A',
    height: 200,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsContainer: {
    paddingHorizontal: 20,
    gap: 12,
    paddingVertical: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  tabSelected: {
    backgroundColor: '#FF6B00',
    borderColor: '#FF6B00',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#A0A0A0',
  },
  tabTextSelected: {
    color: '#FFFFFF',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FF6B00',
  },
  statLabel: {
    fontSize: 12,
    color: '#A0A0A0',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#2A2A2A',
  },
  listContent: {
    paddingHorizontal: 16,
  },
});
