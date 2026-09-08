import { useAuthStore } from '@/lib/store/useAuthStore';
import { useApiStore } from '@/lib/store/useApiStore';
import { HomeHeader } from '@/components/HomeHeader';
import { CategoryTabs } from '@/components/CategoryTabs';
import { FeaturedCard } from '@/components/FeaturedCard';
import { PlaylistCard } from '@/components/PlaylistCard';
import { MusicList } from '@/components/MusicList';
import { CustomTabBar } from '@/components/CustomTabBar';
import { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

const CATEGORIES = ['All', 'New Release', 'Trending', 'Top'];

const MOCK_SONGS: Song[] = [
  {
    id: '1',
    title: 'Jai Jinendra',
    artist: 'Various Artists',
    album: 'Jain Bhajans',
    duration: 240,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400',
  },
  {
    id: '2',
    title: 'Mahavir Swami',
    artist: 'Jain Devotional',
    album: 'Sacred Chants',
    duration: 300,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
  },
  {
    id: '3',
    title: 'Namokar Mantra',
    artist: 'Jain Chants',
    album: 'Mantras',
    duration: 180,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400',
  },
  {
    id: '4',
    title: 'Padmavati Mata',
    artist: 'Devotional Singers',
    album: 'Jain Aartis',
    duration: 260,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=400',
  },
  {
    id: '5',
    title: 'Ajitnath Bhajan',
    artist: 'Jain Bhajan Club',
    album: 'Tirthankar Songs',
    duration: 195,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400',
  },
  {
    id: '6',
    title: 'Parshvanath Stuti',
    artist: 'Devotional Masters',
    album: 'Sacred Hymns',
    duration: 225,
    uri: '',
    coverArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
  },
];

const RECENT_PLAYLISTS = [
  { id: '1', name: 'Morning Prayers', count: 15, image: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200' },
  { id: '2', name: 'Evening Aartis', count: 12, image: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=200' },
  { id: '3', name: 'Meditation Mix', count: 20, image: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200' },
  { id: '4', name: 'Festival Special', count: 8, image: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=200' },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { homeData } = useApiStore();
  const [selectedCategory, setSelectedCategory] = useState(0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Background Gradient Effect */}
      <View style={styles.backgroundEffect} />

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <HomeHeader
          userName={user?.name || 'Guest'}
          avatarUrl={user?.id ? `https://ui-avatars.com/api/?name=${user.name}&background=FF6B00&color=fff` : undefined}
        />

        {/* Category Tabs */}
        <CategoryTabs
          categories={CATEGORIES}
          selectedIndex={selectedCategory}
          onSelect={setSelectedCategory}
        />

        {/* Inspired for you Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Inspired for you</Text>
          <FeaturedCard
            title="Soundtrack of the week"
            subtitle="Fresh songs. Bold vibes. Made for your mood."
            imageUrl="https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800"
            song={MOCK_SONGS[0]}
          />
        </View>

        {/* Top playlists today Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Top playlists today</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.playlistsContainer}
          >
            {MOCK_SONGS.map((song, index) => (
              <PlaylistCard
                key={song.id}
                title={song.title}
                artist={song.artist}
                songCount={Math.floor(Math.random() * 10) + 5}
                imageUrl={song.coverArt}
                songs={MOCK_SONGS}
              />
            ))}
          </ScrollView>
        </View>

        {/* Recently Played Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recently played</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.recentGrid}>
            {RECENT_PLAYLISTS.map((playlist) => (
              <TouchableOpacity key={playlist.id} style={styles.recentItem}>
                <View style={styles.recentImageContainer}>
                  <LinearGradient
                    colors={['#FF6B00', '#FF8C33']}
                    style={styles.recentImage}
                  />
                  <View style={styles.recentPlayButton}>
                    <Ionicons name="play" size={16} color="#FFFFFF" />
                  </View>
                </View>
                <Text style={styles.recentName} numberOfLines={1}>{playlist.name}</Text>
                <Text style={styles.recentCount}>{playlist.count} songs</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Trending Songs Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Trending now</Text>
            <TouchableOpacity>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <MusicList
            songs={MOCK_SONGS.slice(0, 4)}
            showIndex={true}
            showDuration={true}
            showArtist={true}
          />
        </View>

        {/* Quick Access Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick access</Text>
          <View style={styles.quickAccessGrid}>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#FF6B0020' }]}>
                <Ionicons name="heart" size={24} color="#FF6B00" />
              </View>
              <Text style={styles.quickAccessText}>Liked Songs</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#30D15820' }]}>
                <Ionicons name="download" size={24} color="#30D158" />
              </View>
              <Text style={styles.quickAccessText}>Downloads</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#007AFF20' }]}>
                <Ionicons name="time" size={24} color="#007AFF" />
              </View>
              <Text style={styles.quickAccessText}>Recent</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAccessItem}>
              <View style={[styles.quickAccessIcon, { backgroundColor: '#AF52DE20' }]}>
                <Ionicons name="mic" size={24} color="#AF52DE" />
              </View>
              <Text style={styles.quickAccessText}>Artists</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Spacer for Tab Bar */}
        <View style={{ height: 120 }} />
      </ScrollView>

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
  backgroundEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    backgroundColor: '#1A1A1A',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  seeAll: {
    fontSize: 14,
    color: '#FF6B00',
    fontWeight: '500',
  },
  playlistsContainer: {
    paddingHorizontal: 20,
    gap: 16,
  },
  recentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  recentItem: {
    width: '47%',
  },
  recentImageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 8,
  },
  recentImage: {
    flex: 1,
  },
  recentPlayButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6B00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  recentCount: {
    fontSize: 12,
    color: '#A0A0A0',
  },
  quickAccessGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  quickAccessItem: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  quickAccessIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAccessText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
