import { Song } from "@/types/song";
import { createAudioPlayer, AudioPlayer as ExpoAudioPlayer, AudioStatus } from "expo-audio";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface PlayerState {
  currentSong: Song | null;
  queue: Song[];
  isPlaying: boolean;
  position: number;
  duration: number;
  repeat: "off" | "all" | "one";
  shuffle: boolean;
  volume: number;

  // Player instance
  player: ExpoAudioPlayer | null;

  // Actions
  playSong: (song: Song, queue?: Song[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekTo: (position: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  setQueue: (queue: Song[]) => void;
  addToQueue: (songs: Song[]) => void;
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  unload: () => Promise<void>;
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      currentSong: null,
      queue: [],
      isPlaying: false,
      position: 0,
      duration: 0,
      repeat: "off",
      shuffle: false,
      volume: 1,
      player: null,

      playSong: async (song: Song, queue?: Song[]) => {
        const { player } = get();

        // Remove existing player
        if (player) {
          player.remove();
        }

        // Create new player with the audio source
        const newPlayer = createAudioPlayer({ uri: song.localUri || song.uri });

        // Set up status updates
        newPlayer.addListener('playbackStatusUpdate', (status: AudioStatus) => {
          if (status) {
            set({
              position: status.currentTime,
              duration: status.duration,
              isPlaying: status.playing,
            });

            // Handle track end
            if (status.didJustFinish) {
              get().next();
            }
          }
        });

        newPlayer.play();

        set({
          player: newPlayer,
          currentSong: song,
          isPlaying: true,
          position: 0,
          duration: song.duration || 0,
          queue: queue || get().queue,
        });
      },

      togglePlayPause: async () => {
        const { player, isPlaying } = get();
        if (!player) return;

        if (isPlaying) {
          player.pause();
        } else {
          player.play();
        }
      },

      seekTo: async (position: number) => {
        const { player } = get();
        if (!player) return;
        await player.seekTo(position);
      },

      setVolume: async (volume: number) => {
        const { player } = get();
        if (player) {
          player.volume = volume;
        }
        set({ volume });
      },

      next: async () => {
        const { queue, currentSong, repeat, shuffle } = get();
        if (!queue.length || !currentSong) return;

        const currentIndex = queue.findIndex(
          (s) => s.id === currentSong.id
        );
        let nextIndex: number;

        if (shuffle) {
          nextIndex = Math.floor(Math.random() * queue.length);
        } else {
          nextIndex = currentIndex + 1;
          if (nextIndex >= queue.length) {
            if (repeat === "all") {
              nextIndex = 0;
            } else {
              set({ isPlaying: false });
              return;
            }
          }
        }

        const nextSong = queue[nextIndex];
        if (nextSong) {
          await get().playSong(nextSong);
        }
      },

      previous: async () => {
        const { queue, currentSong, position } = get();
        if (!queue.length || !currentSong) return;

        // If more than 3 seconds in, restart
        if (position > 3) {
          await get().seekTo(0);
          return;
        }

        const currentIndex = queue.findIndex(
          (s) => s.id === currentSong.id
        );
        const prevIndex = Math.max(0, currentIndex - 1);
        const prevSong = queue[prevIndex];

        if (prevSong) {
          await get().playSong(prevSong);
        }
      },

      toggleRepeat: () => {
        const { repeat } = get();
        const modes: ("off" | "all" | "one")[] = ["off", "all", "one"];
        const nextIndex = (modes.indexOf(repeat) + 1) % modes.length;
        set({ repeat: modes[nextIndex] });
      },

      toggleShuffle: () => {
        set((state) => ({ shuffle: !state.shuffle }));
      },

      setQueue: (queue: Song[]) => set({ queue }),

      addToQueue: (songs: Song[]) =>
        set((state) => ({ queue: [...state.queue, ...songs] })),

      removeFromQueue: (songId: string) =>
        set((state) => ({
          queue: state.queue.filter((s) => s.id !== songId),
        })),

      clearQueue: () => set({ queue: [] }),

      unload: async () => {
        const { player } = get();
        if (player) {
          player.remove();
        }
        set({
          player: null,
          currentSong: null,
          isPlaying: false,
          position: 0,
          duration: 0,
        });
      },
    }),
    {
      name: "player-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        currentSong: state.currentSong,
        queue: state.queue,
        repeat: state.repeat,
        shuffle: state.shuffle,
        volume: state.volume,
      }),
    }
  )
);
