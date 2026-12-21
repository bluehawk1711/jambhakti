import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { useSearch } from "@/providers/search-context";
import { Song } from "@/types/song";
import type { ApiArtist, ApiAlbum } from "@/types/api";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { Button } from "@/components/ui/button";
import { useColor } from "@/hooks/useColor";
import { triggerHaptic } from "@/hooks/useHaptics";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  useSearchSongsInfinite,
  useSearchArtistsInfinite,
  useSearchAlbumsInfinite,
} from "@/lib/api/queries";
import { flattenPages } from "@/lib/api/pagination";
import React, { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ActivityIndicator,
  ListRenderItemInfo,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";
import Animated, { useAnimatedScrollHandler } from "react-native-reanimated";
import { Image } from "expo-image";
import { Search, Music, Play, Mic, Disc, ChevronRight, X } from "lucide-react-native";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useTranslation } from "@/lib/i18n";
import { useTabBarScrollSync } from "@/hooks/useTabBarScrollSync";
import { useTabBarLayout } from "@/lib/navigation/tabBarLayout";

const SEARCH_TABS = ["Songs", "Artists", "Albums"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];
type SearchResult = Song | ApiArtist | ApiAlbum;

const TAB_LABEL_KEYS: Record<SearchTab, string> = {
  Songs: "search.songs",
  Artists: "search.artists",
  Albums: "search.albums",
};

const resultKey = (item: SearchResult): string => {
  if ("artist_name" in item) return `artist_${item.id}`;
  if ("album_name" in item) return `album_${item.aid}`;
  return String(item.id ?? item.uri);
};

export default function SearchScreen() {
  const playSong = usePlayerStore((s) => s.playSong);
  const { searchText, setSearchText } = useSearch();
  const { q: searchParam } = useLocalSearchParams<{ q?: string }>();
  const { t } = useTranslation();
  const { onScrollWorklet } = useTabBarScrollSync();
  const { contentBottomPadding } = useTabBarLayout();
  const scrollHandler = useAnimatedScrollHandler((event) => {
    onScrollWorklet(event);
  });

  const [selectedTab, setSelectedTab] = useState<SearchTab>("Songs");

  // Deep links to /search?q=... prefill the search box.
  useEffect(() => {
    if (typeof searchParam === "string" && searchParam.trim()) {
      setSearchText(searchParam);
    }
  }, [searchParam, setSearchText]);

  const inputRef = useRef<TextInput>(null);

  // Keyboard opens whenever the search tab is entered. autoFocus would only
  // fire on first mount — the tab screen stays mounted after that, so this
  // re-focuses on every tab return (and not while a result is being viewed,
  // which keeps focus state unchanged between focus events).
  useFocusEffect(
    useCallback(() => {
      inputRef.current?.focus();
    }, [])
  );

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

  // Derived, not stored: dropping below 2 characters invalidates the committed
  // query immediately, so stale results can never linger behind a cleared input.
  const committedQuery = searchText.trim().length >= 2 ? debouncedQuery : '';

  // Only the visible tab fetches — previously all three fired per query.
  const songsQuery = useSearchSongsInfinite(committedQuery, selectedTab === 'Songs');
  const artistsQuery = useSearchArtistsInfinite(committedQuery, selectedTab === 'Artists');
  const albumsQuery = useSearchAlbumsInfinite(committedQuery, selectedTab === 'Albums');

  const songResults = useMemo(() => flattenPages(songsQuery.data), [songsQuery.data]);
  const artistResults = useMemo(() => flattenPages(artistsQuery.data), [artistsQuery.data]);
  const albumResults = useMemo(() => flattenPages(albumsQuery.data), [albumsQuery.data]);

  const activeQuery =
    selectedTab === 'Songs'
      ? songsQuery
      : selectedTab === 'Artists'
        ? artistsQuery
        : albumsQuery;

  const loadMore = useCallback(() => {
    if (activeQuery.hasNextPage && !activeQuery.isFetchingNextPage) {
      void activeQuery.fetchNextPage();
    }
  }, [activeQuery]);

  const background = useColor("background");
  const card = useColor("card");
  const foreground = useColor("foreground");
  // See PlayerBar: `muted` is a surface tint, not a text color.
  const muted = useColor("mutedForeground");
  const primary = useColor("primary");
  const border = useColor("border");

  const handlePlaySong = (song: Song) => {
    triggerHaptic("impact-light");
    // Queue the whole first page so "next" keeps working from search results.
    playSong(song, songResults.length > 0 ? songResults : [song]);
  };

  const openArtist = (artist: ApiArtist) => {
    triggerHaptic("impact-light");
    router.push({
      pathname: "/artist/[name]",
      params: { name: artist.artist_name },
    });
  };

  const openAlbum = (album: ApiAlbum) => {
    triggerHaptic("impact-light");
    router.push({
      pathname: "/album/[id]",
      params: { id: String(album.aid), name: album.album_name, image: album.album_image },
    });
  };

  const renderSong = (item: Song) => (
    <Pressable
      style={({ pressed }) => [
        styles.songCard,
        { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
      ]}
      onPress={() => handlePlaySong(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.title} — ${item.artist}`}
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

  const renderArtist = (item: ApiArtist) => (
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
      <ChevronRight size={18} color={muted} />
    </Pressable>
  );

  const renderAlbum = (item: ApiAlbum) => (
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
      <ChevronRight size={18} color={muted} />
    </Pressable>
  );

  // Full-screen spinner only while the active tab has nothing to show yet.
  const isSearching = committedQuery.length >= 2 && activeQuery.isLoading;

  const results: SearchResult[] =
    selectedTab === "Songs"
      ? songResults
      : selectedTab === "Artists"
        ? artistResults
        : albumResults;

  const renderItem = ({ item }: ListRenderItemInfo<SearchResult>) => {
    if ("artist_name" in item) return renderArtist(item);
    if ("album_name" in item) return renderAlbum(item);
    return renderSong(item);
  };

  const hasQuery = searchText.trim().length >= 2;

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <ScreenHeader title={t("search.title")} showBack />

      {/* In-page search input (native header search bar was removed with the double-header fix). */}
      <View style={styles.searchContainer}>
        <Input
          ref={inputRef}
          placeholder={t("search.placeholder")}
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          containerStyle={styles.searchInput}
        />
        {searchText.length > 0 && (
          <Button
            size="icon"
            variant="ghost"
            onPress={() => {
              setSearchText("");
              setDebouncedQuery("");
              inputRef.current?.focus();
            }}
            style={styles.clearButton}
            accessibilityLabel={t("common.clear", "Clear")}
          >
            <X size={18} color={muted} />
          </Button>
        )}
        <Button
          onPress={() => setDebouncedQuery(searchText.trim())}
          size="icon"
          style={styles.searchButton}
          label={t("common.search")}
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
            onPress={() => {
              triggerHaptic("selection");
              setSelectedTab(tab);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: selectedTab === tab }}
          >
            <Text
              style={[
                styles.tabText,
                { color: muted },
                selectedTab === tab && { color: primary, fontWeight: '600' },
              ]}
            >
              {t(TAB_LABEL_KEYS[tab])}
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
            {t("search.minChars")}
          </Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text variant="body" style={{ color: muted, textAlign: "center" }}>
            {t("search.noResultsSub")}
          </Text>
        </View>
      ) : (
        <Animated.FlatList
          data={results}
          renderItem={renderItem}
          keyExtractor={resultKey}
          contentContainerStyle={[styles.listContent, { paddingBottom: contentBottomPadding }]}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={
            activeQuery.isFetchingNextPage ? (
              <ActivityIndicator style={styles.footer} color={primary} />
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: {
    // Flex on the Input's own style (wrapper), not the inner text field —
    // inputStyle left the wrapper at intrinsic width and pushed the button
    // off-screen.
    flex: 1,
  },
  searchButton: {
    width: 48,
    height: 48,
    paddingHorizontal: 0,
  },
  clearButton: {
    width: 40,
    height: 48,
    paddingHorizontal: 0,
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
  },
  footer: { paddingVertical: 20 },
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
