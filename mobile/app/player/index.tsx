import { usePlayerStore } from "@/lib/store/usePlayerStore";
import { AudioPlayer } from "@/components/ui/audio-player";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { View } from "@/components/ui/view";
import { useColor } from "@/hooks/useColor";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import {
  ChevronDown,
  Heart,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Music,
} from "lucide-react-native";
import { StyleSheet, Pressable } from "react-native";

export default function PlayerScreen() {
  const router = useRouter();
  const {
    currentSong,
    isPlaying,
    queue,
    repeat,
    shuffle,
    toggleRepeat,
    toggleShuffle,
    next,
    previous,
  } = usePlayerStore();

  const background = useColor("background");
  const foreground = useColor("foreground");
  const muted = useColor("muted");
  const primary = useColor("primary");
  const card = useColor("card");

  if (!currentSong) {
    return (
      <View style={[styles.container, { backgroundColor: background }]}>
        <View style={styles.emptyContainer}>
          <Music size={64} color={muted} />
          <Text variant="body" style={{ color: muted, marginTop: 16 }}>
            No song playing
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Button
          variant="ghost"
          size="icon"
          onPress={() => router.back()}
        >
          <ChevronDown size={24} color={foreground} />
        </Button>
        <Text variant="caption" style={{ color: muted }}>
          Now Playing
        </Text>
        <Button variant="ghost" size="icon">
          <Heart size={24} color={foreground} />
        </Button>
      </View>

      {/* Cover Art */}
      <View style={styles.coverContainer}>
        {currentSong.coverArt ? (
          <Image
            source={{ uri: currentSong.coverArt }}
            style={styles.coverImage}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.coverImage, styles.coverPlaceholder]}>
            <Music size={64} color={muted} />
          </View>
        )}
      </View>

      {/* Song Info */}
      <View style={styles.songInfo}>
        <Text
          variant="title"
          numberOfLines={1}
          style={{ color: foreground, fontWeight: "700" }}
        >
          {currentSong.title}
        </Text>
        <Text variant="body" numberOfLines={1} style={{ color: muted }}>
          {currentSong.artist}
        </Text>
      </View>

      {/* Audio Player */}
      <View style={styles.playerContainer}>
        <AudioPlayer
          source={{ uri: currentSong.localUri || currentSong.uri }}
          showWaveform={true}
          showProgressBar={true}
          showControls={true}
          showTimer={true}
          autoPlay={true}
        />
      </View>

      {/* Extra Controls */}
      <View style={styles.extraControls}>
        <Button
          variant="ghost"
          size="icon"
          onPress={toggleShuffle}
          style={styles.extraButton}
        >
          <Shuffle
            size={20}
            color={shuffle ? primary : muted}
          />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onPress={previous}
          style={styles.extraButton}
        >
          <SkipBack size={24} color={foreground} />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onPress={next}
          style={styles.extraButton}
        >
          <SkipForward size={24} color={foreground} />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onPress={toggleRepeat}
          style={styles.extraButton}
        >
          <Repeat
            size={20}
            color={repeat !== "off" ? primary : muted}
          />
        </Button>
      </View>

      {/* Queue Info */}
      {queue.length > 0 && (
        <View style={styles.queueInfo}>
          <Text variant="caption" style={{ color: muted }}>
            {queue.length} songs in queue
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  coverContainer: {
    alignItems: "center",
    paddingVertical: 24,
  },
  coverImage: {
    width: 280,
    height: 280,
    borderRadius: 16,
  },
  coverPlaceholder: {
    backgroundColor: "rgba(128,128,128,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  songInfo: {
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 8,
  },
  playerContainer: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  extraControls: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 24,
    marginTop: 24,
    paddingHorizontal: 24,
  },
  extraButton: {
    width: 48,
    height: 48,
  },
  queueInfo: {
    alignItems: "center",
    marginTop: 16,
  },
});
