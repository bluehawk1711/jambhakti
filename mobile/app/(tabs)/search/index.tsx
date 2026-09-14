import { useApiStore } from "@/lib/store/useApiStore";
import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useSearch } from "@/providers/search-context";
import { Song } from "@/types/song";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { Button } from "@/components/ui/button";
import { useColor } from "@/hooks/useColor";
import { api } from "@/lib/api/apiMethods";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Search, Music, Play, Mic, Disc } from "lucide-react-native";

const SEARCH_TABS = ["Songs", "Artists", "Albums"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

export default function SearchScreen() {
  const { searchResults, isLoading, searchSongs } = useApiStore();
  const { playSong } = usePlayerStore();
  const { user } = useAuthStore();
  const { searchText, setSearchText } = useSearch();

  const [selectedTab, setSelectedTab] = useState<SearchTab>("Songs");
  const [artistResults, setArtistResults] = useState<any[]>([]);
  const [albumResults, setAlbumResults] = useState<any[]>([]);
  const [searchingArtists, setSearchingArtists] = useState(false);
  const [searchingAlbums, setSearchingAlbums] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const background = useColor("background");
  const card = useColor("card");
  const foreground = useColor("foreground");
  const muted = useColor("muted");
  const primary = useColor("primary");
  const border = useColor("border");

  const handleSearch = useCallback(
    async (text: string) => {
      if (text.trim().length < 2) return;
      const q = text.trim();

      if (selectedTab === "Songs") {
        searchSongs(q, user?.id);
      } else if (selectedTab === "Artists") {
        setSearchingArtists(true);
        try {
          const allArtists = await api.getArtists(1);
          const filtered = allArtists.filter((a: any) =>
            (a.artist_name || a.name || "").toLowerCase().includes(q.toLowerCase())
          );
          setArtistResults(filtered);
        } catch {
          setArtistResults([]);
        } finally {
          setSearchingArtists(false);
        }
      } else if (selectedTab === "Albums") {
        setSearchingAlbums(true);
        try {
          const allAlbums = await api.getAlbums(1);
          const filtered = allAlbums.filter((a: any) =>
            (a.album_name || a.name || "").toLowerCase().includes(q.toLowerCase())
          );
          setAlbumResults(filtered);
        } catch {
          setAlbumResults([]);
        } finally {
          setSearchingAlbums(false);
        }
      }
    },
    [user?.id, searchSongs, selectedTab]
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (searchText.trim().length >= 2) {
      debounceRef.current = setTimeout(() => handleSearch(searchText), 400);
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchText, handleSearch]);

  const handlePlaySong = (song: Song) => {
    playSong(song, searchResults);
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

  const renderArtist = ({ item }: { item: any }) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.songImage, styles.songImagePlaceholder]}>
        <Mic size={24} color={primary} />
      </View>
      <View style={styles.songInfo}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {item.artist_name || item.name}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          Artist
        </Text>
      </View>
    </Pressable>
  );

  const renderAlbum = ({ item }: { item: any }) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.songImage, styles.songImagePlaceholder]}>
        <Disc size={24} color={primary} />
      </View>
      <View style={styles.songInfo}>
        <Text
          variant="body"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {item.album_name || item.name}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          Album
        </Text>
      </View>
    </Pressable>
  );

  const isSearching = selectedTab === "Songs" ? isLoading : selectedTab === "Artists" ? searchingArtists : searchingAlbums;
  const results = selectedTab === "Songs" ? searchResults : selectedTab === "Artists" ? artistResults : albumResults;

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
        <Button onPress={() => handleSearch(searchText)} style={styles.searchButton}>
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
      ) : results.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text variant="body" style={{ color: muted, textAlign: "center" }}>
            {searchText
              ? "No results found"
              : `Search for ${selectedTab.toLowerCase()}`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          renderItem={selectedTab === "Songs" ? renderSong : selectedTab === "Artists" ? renderArtist : renderAlbum}
          keyExtractor={(item: any) => String(item.id || item.uri || item.artist_name || item.album_name)}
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
