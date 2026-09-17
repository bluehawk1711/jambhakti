import {
  AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
  requestNotificationPermissionsAsync,
} from 'expo-audio';

interface LockScreenMetadata {
  title: string;
  artist: string;
  artworkUrl?: string;
}

interface PlaybackStatus {
  isLoaded: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isBuffering: boolean;
  didJustFinish: boolean;
  volume: number;
  error: string | null;
}

class ExpoAudioService {
  private player: AudioPlayer | null = null;
  private initialized = false;
  private didJustFinish = false;
  private isBuffering = false;
  private lastError: string | null = null;
  private listeners: ((status: PlaybackStatus) => void)[] = [];

  async init(): Promise<void> {
    if (this.initialized) return;

    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
    });

    await requestNotificationPermissionsAsync();

    this.initialized = true;
  }

  load(uri: string): void {
    this.didJustFinish = false;
    if (this.player) {
      this.player.remove();
    }
    this.player = createAudioPlayer({ uri });

    this.player.addListener('playbackStatusUpdate', (status) => {
      this.didJustFinish = status.didJustFinish;
      this.isBuffering = status.isBuffering;
      this.lastError = status.error ?? null;
      this.notifyListeners();
    });
  }

  play(): void {
    this.player?.play();
  }

  pause(): void {
    this.player?.pause();
  }

  seekTo(seconds: number): void {
    this.player?.seekTo(seconds);
  }

  setVolume(volume: number): void {
    if (this.player) {
      this.player.volume = volume;
    }
  }

  setRate(rate: number): void {
    if (this.player) {
      this.player.playbackRate = rate;
    }
  }

  getPlaybackStatus(): PlaybackStatus | null {
    if (!this.player) return null;

    return {
      isLoaded: this.player.isLoaded,
      isPlaying: this.player.playing,
      currentTime: this.player.currentTime,
      duration: this.player.duration,
      isBuffering: this.isBuffering,
      didJustFinish: this.didJustFinish,
      volume: this.player.volume,
      error: this.lastError,
    };
  }

  checkDidJustFinish(): boolean {
    return this.didJustFinish;
  }

  resetDidJustFinish(): void {
    this.didJustFinish = false;
  }

  addListener(callback: (status: PlaybackStatus) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  private notifyListeners(): void {
    const status = this.getPlaybackStatus();
    if (!status) return;
    for (const listener of this.listeners) {
      listener(status);
    }
  }

  async setActiveForLockScreen(metadata: LockScreenMetadata): Promise<void> {
    if (!this.player) return;

    try {
      this.player.setActiveForLockScreen(true, {
        title: metadata.title,
        artist: metadata.artist,
        artworkUrl: metadata.artworkUrl,
      });
    } catch {
      // Lock screen controls not supported on this device
    }
  }

  clearLockScreenControls(): void {
    if (!this.player) return;

    try {
      this.player.clearLockScreenControls();
    } catch {
      // Ignore
    }
  }

  remove(): void {
    if (this.player) {
      this.player.remove();
      this.player = null;
    }
    this.didJustFinish = false;
    this.isBuffering = false;
    this.lastError = null;
    this.listeners = [];
  }

  getPlayer(): AudioPlayer | null {
    return this.player;
  }
}

export const expoAudioService = new ExpoAudioService();
