"use client";

import * as React from "react";

export interface Song {
  /** Catalogue row id — used to tell which card is "now playing". */
  id?: number;
  name: string;
  artists: Array<string>;
  album: { name: string; image: string };
  duration: number; // Duration in seconds
  /**
   * Playable URL. Empty/undefined means there is nothing to play (missing
   * file, or the row was never given a source).
   */
  url?: string;
}

// Helper function to format time from seconds to MM:SS
export const formatTime = (timeInSeconds: number): string => {
  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = Math.floor(timeInSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
};

export type RepeatMode = "off" | "track" | "context";

export interface UseMusicPlayerProps {
  song: Song | null;
}

export interface UseMusicPlayerReturn {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  progressPercentage: number;
  formattedCurrentTime: string;
  formattedDuration: string;
  isShuffling: boolean;
  repeatMode: RepeatMode;
  /** Set when the track could not be played (missing, corrupt, blocked). */
  error: string | null;
  togglePlayPause: () => void;
  handleSliderChange: (value: number | readonly number[]) => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentTime: React.Dispatch<React.SetStateAction<number>>;
}

const PLAYBACK_ERROR =
  "This track can’t be played — the audio file is missing or corrupt.";

/**
 * The admin panel's player.
 *
 * It used to be a simulation: a setInterval that advanced a progress bar
 * without any audio behind it, so every song "played" (silently) and broken
 * files looked fine. This drives a real HTMLAudioElement instead — the URL
 * comes from the admin API (a signed, expiring stream link for local files),
 * so the browser does the decoding, and `onError` reports what went wrong.
 */
export function useMusicPlayer({
  song,
}: UseMusicPlayerProps): UseMusicPlayerReturn {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(song?.duration ?? 0);
  const [isShuffling, setIsShuffling] = React.useState(false);
  const [repeatMode, setRepeatMode] = React.useState<RepeatMode>("off");
  const [error, setError] = React.useState<string | null>(null);

  // The ended handler needs the current repeat mode without re-creating the
  // audio element on every change.
  const repeatModeRef = React.useRef<RepeatMode>(repeatMode);
  React.useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  const url = song?.url ?? "";

  // One element for the whole panel; the track changes by swapping `src`.
  React.useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    // The element is the source of truth for "is it playing": the events
    // cover autoplay, the pause button and a track that stops on its own.
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (repeatModeRef.current === "track") {
        audio.currentTime = 0;
        void audio.play().catch(() => setIsPlaying(false));
        return;
      }
      setCurrentTime(audio.duration || 0);
    };
    const onError = () => {
      setError(PLAYBACK_ERROR);
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audioRef.current = null;
    };
  }, []);

  // Load the new track (and try to start it).
  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setError(null);
    setCurrentTime(0);
    setDuration(song?.duration ?? 0);

    if (!song || !url) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    if (audio.getAttribute("src") !== url) {
      audio.src = url;
      audio.load();
    }

    // The audition click is a user gesture, so the browser normally allows
    // this; when it does not (autoplay policy), say so instead of leaving a
    // silent "playing" state.
    void audio.play().catch(() => {
      setError("Press play to start this track.");
    });
  }, [song, url]);

  const togglePlayPause = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !url) return;

    if (audio.paused) {
      setError(null);
      void audio.play().catch(() => {
        setError(PLAYBACK_ERROR);
      });
    } else {
      audio.pause();
    }
  }, [url]);

  const seekTo = React.useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !url) return;
      const total = Number.isFinite(audio.duration) ? audio.duration : duration;
      const target = Math.max(0, Math.min(seconds, total || seconds));
      audio.currentTime = target;
      setCurrentTime(target);
    },
    [url, duration],
  );

  const handleSliderChange = (value: number | readonly number[]) => {
    const audio = audioRef.current;
    if (!audio || !url) return;
    const v = typeof value === "number" ? value : value[0];
    const total = duration || 0;
    if (!total) return;
    const newTime = (v / 100) * total;
    audio.currentTime = newTime;
    setCurrentTime(newTime);
    if (audio.paused) {
      void audio.play().catch(() => setError(PLAYBACK_ERROR));
    }
  };

  const progressPercentage =
    duration > 0 ? (currentTime / duration) * 100 : 0;

  const toggleShuffle = React.useCallback(() => {
    setIsShuffling((prev) => !prev);
  }, []);

  const toggleRepeat = React.useCallback(() => {
    setRepeatMode((prevMode) => {
      if (prevMode === "off") return "context";
      if (prevMode === "context") return "track";
      return "off";
    });
  }, []);

  return {
    isPlaying,
    currentTime,
    duration,
    progressPercentage,
    formattedCurrentTime: formatTime(currentTime),
    formattedDuration: formatTime(duration),
    isShuffling,
    repeatMode,
    error,
    togglePlayPause,
    handleSliderChange: handleSliderChange,
    seekTo,
    toggleShuffle,
    toggleRepeat,
    setIsPlaying, // Exposing these if direct manipulation is needed
    setCurrentTime, // Exposing these if direct manipulation is needed
  };
}
