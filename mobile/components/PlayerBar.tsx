import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { Button } from "@/components/ui/button";
import { useColor } from "@/hooks/useColor";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Pressable, StyleSheet } from "react-native";
import { Play, Pause, Music } from "lucide-react-native";

export function PlayerBar() {
  const router = useRouter();
  const { currentSong, isPlaying, togglePlayPause } = usePlayerStore();

  const card = useColor("card");
  const foreground = useColor("foreground");
  const muted = useColor("muted");
  const primary = useColor("primary");

  if (!currentSong) return null;

  const handlePress = () => {
    router.push("/player");
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        { backgroundColor: card, opacity: pressed ? 0.9 : 1 },
      ]}
      onPress={handlePress}
    >
      {/* Cover Art */}
      {currentSong.coverArt ? (
        <Image source={{ uri: currentSong.coverArt }} style={styles.cover} />
      ) : (
        <View style={[styles.cover, styles.coverPlaceholder]}>
          <Music size={20} color={muted} />
        </View>
      )}

      {/* Song Info */}
      <View style={styles.info}>
        <Text
          variant="caption"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "600" }}
        >
          {currentSong.title}
        </Text>
        <Text variant="caption" numberOfLines={1} style={{ color: muted }}>
          {currentSong.artist}
        </Text>
      </View>

      {/* Play/Pause Button */}
      <Button
        size="icon"
        variant="ghost"
        onPress={togglePlayPause}
        style={styles.playButton}
      >
        {isPlaying ? (
          <Pause size={20} color={primary} />
        ) : (
          <Play size={20} color={primary} />
        )}
      </Button>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 80,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    borderRadius: 12,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  cover: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  coverPlaceholder: {
    backgroundColor: "rgba(128,128,128,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  info: {
    flex: 1,
    gap: 2,
  },
  playButton: {
    width: 40,
    height: 40,
  },
});
