import { useApiStore } from "@/lib/store/useApiStore";
import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { Song } from "@/types/song";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { Button } from "@/components/ui/button";
import { useColor } from "@/hooks/useColor";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
} from "react-native";
import { Play, Music } from "lucide-react-native";

export default function HomeScreen() {
  const router = useRouter();
  const { homeData, isLoading, fetchHome } = useApiStore();
  const { playSong } = usePlayerStore();
  const { user } = useAuthStore();

  const background = useColor("background");
  const card = useColor("card");
  const foreground = useColor("foreground");
  const muted = useColor("muted");
  const primary = useColor("primary");

  useEffect(() => {
    if (user?.id) {
      fetchHome(user.id);
    }
  }, [user?.id]);

  const handlePlaySong = (song: Song) => {
    playSong(song, homeData);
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

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: background }]}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <View style={styles.header}>
        <Text variant="heading" style={{ color: foreground }}>
          Jambhakti
        </Text>
        <Text variant="caption" style={{ color: muted }}>
          Jain Devotional Music
        </Text>
      </View>

      {homeData.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text variant="body" style={{ color: muted, textAlign: "center" }}>
            No songs available.{"\n"}Please check your connection and try
            again.
          </Text>
        </View>
      ) : (
        <FlatList
          data={homeData}
          renderItem={renderSong}
          keyExtractor={(item) => item.id || item.uri}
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
