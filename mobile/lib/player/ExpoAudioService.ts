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
  /**
   * Lock-screen metadata waiting for a *loaded* player. Activating the media
   * session on a freshly created (not yet loaded) player silently no-ops on
   * some platforms, which left the notification showing the previous track —
   * so activation is deferred until the first loaded status arrives.
   */
  private lockScreenMeta: LockScreenMetadata | null = null;
  private lockScreenPending = false;
  /** True once the media session is active on the persistent player. */
  private lockScreenActive = false;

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
    this.lastError = null;
    // Reuse the single session player instead of remove()+create() on every
    // track. Android releases removed players asynchronously, so rapid
    // prev/next taps used to stack several ExoPlayers and playback-service
    // bindings at once ("multiple audio systems"). replace() swaps the source
    // on the one live player; the listener below is attached only on creation
    // and stays valid across swaps.
    if (this.player) {
      // A rejected source swap (dead network mid-play) would surface as an
      // unhandled rejection otherwise — publish it through the status listener
      // so AudioProvider routes it into its normal error/recovery flow.
      void Promise.resolve(this.player.replace({ uri })).catch((error) => {
        this.lastError =
          error instanceof Error ? error.message : String(error ?? 'Source swap failed');
        this.notifyListeners();
      });
      return;
    }
    this.player = createAudioPlayer({ uri });

    this.player.addListener('playbackStatusUpdate', (status) => {
      this.didJustFinish = status.didJustFinish;
      this.isBuffering = status.isBuffering;
      this.lastError = status.error ?? null;
      // Retry the deferred lock-screen activation now that the player is loaded.
      if (this.lockScreenPending && status.isLoaded) {
        this.activateLockScreen();
      }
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
      // `playbackRate` is a getter-only property on the native player — direct
      // assignment throws "Cannot assign to property 'playbackRate' which has
      // only a getter". The method is the supported setter (keeps pitch).
      this.player.setPlaybackRate(rate, 'high');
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
    // Remember the target and activate as soon as the player reports loaded.
    this.lockScreenMeta = metadata;
    // Session already live on the persistent player: refresh the text only.
    // Full re-activation on every track change can flash the notification.
    if (this.lockScreenActive && this.player) {
      try {
        this.player.updateLockScreenMetadata({
          title: metadata.title,
          artist: metadata.artist,
          artworkUrl: metadata.artworkUrl,
        });
        return;
      } catch {
        // Session was torn down underneath us — fall through and re-activate.
        this.lockScreenActive = false;
      }
    }
    this.lockScreenPending = true;
    if (this.player?.isLoaded) {
      this.activateLockScreen();
    }
  }

  private activateLockScreen(): void {
    const meta = this.lockScreenMeta;
    if (!this.player || !meta) return;

    try {
      this.player.setActiveForLockScreen(
        true,
        {
          title: meta.title,
          artist: meta.artist,
          artworkUrl: meta.artworkUrl,
        },
        // ±10s seek on the lock screen / notification, matching in-app controls.
        { showSeekForward: true, showSeekBackward: true }
      );
      this.lockScreenPending = false;
      this.lockScreenActive = true;
    } catch {
      // Lock screen controls not supported on this device — stop retrying.
      this.lockScreenPending = false;
    }
  }

  /**
   * Metadata-only refresh for the active lock-screen session. Cheaper and
   * safer than re-activating: re-activation on every track change can flash
   * the notification and re-request media session focus.
   */
  updateLockScreenMetadata(metadata: LockScreenMetadata): void {
    if (!this.player) return;
    try {
      this.player.updateLockScreenMetadata({
        title: metadata.title,
        artist: metadata.artist,
        artworkUrl: metadata.artworkUrl,
      });
    } catch {
      // Not supported / not active
    }
  }

  clearLockScreenControls(): void {
    this.lockScreenMeta = null;
    this.lockScreenPending = false;
    this.lockScreenActive = false;
    if (!this.player) return;

    try {
      this.player.clearLockScreenControls();
    } catch {
      // Ignore
    }
  }

  /** True while a live AudioPlayer instance exists this session. */
  hasPlayer(): boolean {
    return this.player !== null;
  }

  remove(): void {
    if (this.player) {
      this.player.remove();
      this.player = null;
    }
    this.didJustFinish = false;
    this.isBuffering = false;
    this.lastError = null;
    this.lockScreenActive = false;
    this.listeners = [];
  }

  getPlayer(): AudioPlayer | null {
    return this.player;
  }
}

export const expoAudioService = new ExpoAudioService();
