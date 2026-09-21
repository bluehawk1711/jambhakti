import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useSearch } from "@/providers/search-context";
import { Song } from "@/types/song";
import type { ApiArtist, ApiAlbum } from "@/types/api";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { Button } from "@/components/ui/button";
import { useColor } from "@/hooks/useColor";
import { router } from "expo-router";
import {
  useSearchSongs,
  useSearchArtists,
  useSearchAlbums,
} from "@/lib/api/queries";
import React, { useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Search, Music, Play, Mic, Disc } from "lucide-react-native";

const SEARCH_TABS = ["Songs", "Artists", "Albums"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

export default function SearchScreen() {
  const { playSong } = usePlayerStore();
  const { user } = useAuthStore();
  const { searchText, setSearchText } = useSearch();

  const [selectedTab, setSelectedTab] = useState<SearchTab>("Songs");

  // Debounce input into `debouncedQuery`; React Query keys per tab+query, so
  // stale responses and duplicate requests are handled by the cache itself.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = searchText.trim();
    if (trimmed.length < 2) return;
    debounceRef.current = setTimeout(() => setDebouncedQuery(trimmed), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchText]);

  const songsQuery = useSearchSongs(debouncedQuery);
  const artistsQuery = useSearchArtists(debouncedQuery);
  const albumsQuery = useSearchAlbums(debouncedQuery);

  const background = useColor("background");
  const card = useColor("card");
  const foreground = useColor("foreground");
  const muted = useColor("muted");
  const primary = useColor("primary");
  const border = useColor("border");

  const handlePlaySong = (song: Song) => {
    const results = songsQuery.data ?? [];
    playSong(song, results.length > 0 ? results : [song]);
  };

  const openArtist = (artist: ApiArtist) => {
    router.push({
      pathname: "/artist/[name]",
      params: { name: artist.artist_name },
    });
  };

  const openAlbum = (album: ApiAlbum) => {
    router.push({
      pathname: "/album/[id]",
      params: { id: String(album.aid), name: album.album_name, image: album.album_image },
    });
  };

  const renderSong = ({ item }: { item: Song }) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
      onPress={() => handlePlaySong(item)}
    >
      {item.coverArt ? (
        <Image source={{ uri: item.coverArt }} style={styles.songImage} />
      ) : (
        <View style={[styles.songImage, styles.songImagePlaceholder]}>
          <Music size={24} color={muted} />
        </View>
      )}
      <View style={styles.songInfo}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {item.title}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          {item.artist}
        </Text>
      </View>
      <Button
        size="icon"
        variant="ghost"
        onPress={() => handlePlaySong(item)}
        style={styles.playButton}
      >
        <Play size={20} color={primary} />
      </Button>
    </Pressable>
  );

  const renderArtist = ({ item }: { item: ApiArtist }) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
      onPress={() => openArtist(item)}
      accessibilityRole="button"
      accessibilityLabel={`Artist ${item.artist_name}`}
    >
      {item.artist_image ? (
        <Image source={{ uri: item.artist_image }} style={styles.songImage} />
      ) : (
        <View style={[styles.songImage, styles.songImagePlaceholder]}>
          <Mic size={24} color={primary} />
        </View>
      )}
      <View style={styles.songInfo}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {item.artist_name}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          Artist
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={muted} />
    </Pressable>
  );

  const renderAlbum = ({ item }: { item: ApiAlbum }) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
      onPress={() => openAlbum(item)}
      accessibilityRole="button"
      accessibilityLabel={`Album ${item.album_name}`}
    >
      {item.album_image ? (
        <Image source={{ uri: item.album_image }} style={styles.songImage} />
      ) : (
        <View style={[styles.songImage, styles.songImagePlaceholder]}>
          <Disc size={24} color={primary} />
        </View>
      )}
      <View style={styles.songInfo}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {item.album_name}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          Album
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={muted} />
    </Pressable>
  );

  const isSearching =
    selectedTab === "Songs"
      ? songsQuery.isFetching && debouncedQuery.length >= 2
      : selectedTab === "Artists"
        ? artistsQuery.isFetching && debouncedQuery.length >= 2
        : albumsQuery.isFetching && debouncedQuery.length >= 2;

  const results: readonly unknown[] =
    selectedTab === "Songs"
      ? songsQuery.data ?? []
      : selectedTab === "Artists"
        ? artistsQuery.data ?? []
        : albumsQuery.data ?? [];

  const hasQuery = searchText.trim().length >= 2;

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <View style={styles.header}>
        <Text variant="heading" style={{ color: foreground }}>
          Search
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Input
          placeholder="Search songs, artists..."
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          inputStyle={styles.searchInput}
        />
        <Button
          onPress={() => setDebouncedQuery(searchText.trim())}
          style={styles.searchButton}
        >
          <Search size={20} color="white" />
        </Button>
      </View>

      {/* Tabs */}
      <View style={[styles.tabsContainer, { borderBottomColor: border }]}>
        {SEARCH_TABS.map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, selectedTab === tab && { borderBottomColor: primary }]}
            onPress={() => setSelectedTab(tab)}
          >
            <Text
              style={[
                styles.tabText,
                { color: muted },
                selectedTab === tab && { color: primary, fontWeight: '600' },
              ]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isSearching ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : !hasQuery ? (
        <View style={styles.emptyContainer}>
          <Text variant="body" style={{ color: muted, textAlign: "center" }}>
            Search for {selectedTab.toLowerCase()}
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text variant="body" style={{ color: muted, textAlign: "center" }}>
            No {selectedTab.toLowerCase()} found for “{debouncedQuery}”
          </Text>
        </View>
      ) : (
        <FlatList
          data={results as unknown as Song[]}
          renderItem={
            selectedTab === "Songs"
              ? renderSong
              : selectedTab === "Artists"
                ? (renderArtist as unknown as (info: { item: Song }) => React.ReactElement)
                : (renderAlbum as unknown as (info: { item: Song }) => React.ReactElement)
          }
          keyExtractor={(item: any) =>
            String(item.id || item.uri || item.artist_name || item.album_name)
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
  },
  searchButton: {
    width: 48,
    height: 48,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: { fontSize: 14, fontWeight: '500' },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  songCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  songImage: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  songImagePlaceholder: {
    backgroundColor: "rgba(128,128,128,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  songInfo: {
    flex: 1,
    gap: 4,
  },
  playButton: {
    width: 40,
    height: 40,
  },
});
