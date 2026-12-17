import {
  type AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';
import { Platform } from 'react-native';

interface LockScreenMetadata {
  title: string;
  artist: string;
  artworkUrl?: string;
  albumTitle?: string;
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
  private initialization: Promise<void> | null = null;
  private playRequest = 0;
  private sourceRevision = 0;
  private wasNativePlaying = false;
  private statusSubscription: { remove(): void } | null = null;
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
  private lockScreenAttempts = 0;
  private lockScreenRetryTimer: ReturnType<typeof setTimeout> | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initialization) return this.initialization;
    this.initialization = setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
    }).then(() => {
      this.initialized = true;
    }).finally(() => {
      this.initialization = null;
    });
    return this.initialization;
  }

  load(uri: string): void {
    this.playRequest++;
    const sourceRevision = ++this.sourceRevision;
    this.didJustFinish = false;
    this.lastError = null;
    this.isBuffering = false;
    this.wasNativePlaying = false;
    // Reuse the single session player instead of remove()+create() on every
    // track. Android releases removed players asynchronously, so rapid
    // prev/next taps used to stack several ExoPlayers and playback-service
    // bindings at once ("multiple audio systems"). replace() swaps the source
    // on the one live player; the listener below is attached only on creation
    // and stays valid across swaps.
    if (this.player) {
      const player = this.player;
      // Stop the previous source before the native replacement is queued.
      player.pause();
      // A rejected source swap (dead network mid-play) would surface as an
      // unhandled rejection otherwise — publish it through the status listener
      // so AudioProvider routes it into its normal error/recovery flow.
      void Promise.resolve(player.replace({ uri })).catch((error) => {
        if (this.player !== player || sourceRevision !== this.sourceRevision) return;
        this.lastError =
          error instanceof Error ? error.message : String(error ?? 'Source swap failed');
        this.notifyListeners();
      });
      return;
    }
    const player = createAudioPlayer({ uri });
    this.player = player;

    this.statusSubscription = player.addListener('playbackStatusUpdate', (status) => {
      if (this.player !== player) return;
      // Lock-screen/headset/OS pause commands bypass the JS pause() method.
      // Observe a real playing-to-paused transition to cancel stale recovery.
      if (this.wasNativePlaying && !status.playing && !status.isBuffering &&
          !status.error && !status.didJustFinish) this.playRequest++;
      this.wasNativePlaying = status.playing;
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
    const player = this.player;
    const request = ++this.playRequest;
    // The provider initializes asynchronously. A fast first tap must still
    // wait for the background audio session before starting playback.
    void this.init().then(() => {
      if (player !== this.player || request !== this.playRequest) return;
      player?.play();
    }).catch((error: unknown) => {
      if (player !== this.player || request !== this.playRequest) return;
      this.lastError = error instanceof Error ? error.message : 'Audio session setup failed';
      this.notifyListeners();
    });
  }

  pause(): void {
    this.playRequest++;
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
    this.lockScreenAttempts = 0;
    // Session already live on the persistent player: refresh the text only.
    // Full re-activation on every track change can flash the notification.
    if (this.lockScreenActive && this.player) {
      try {
        this.player.updateLockScreenMetadata({
          title: metadata.title,
          artist: metadata.artist,
          artworkUrl: metadata.artworkUrl,
          albumTitle: metadata.albumTitle ?? 'Jambh Bhakti',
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
    if (!this.player || !meta || this.lockScreenAttempts >= 3) return;
    this.lockScreenAttempts++;

    try {
      this.player.setActiveForLockScreen(
        true,
        {
          title: meta.title,
          artist: meta.artist,
          artworkUrl: meta.artworkUrl,
          albumTitle: meta.albumTitle ?? 'Jambh Bhakti',
        },
        // ±10s seek on the lock screen / notification, matching in-app controls.
        { showSeekForward: true, showSeekBackward: true, isLiveStream: false }
      );
      this.lockScreenPending = false;
      this.lockScreenActive = true;
    } catch (error) {
      // A foreground service can bind after the first loaded event. Allow a
      // bounded retry on subsequent status updates rather than losing controls.
      this.lockScreenPending = this.lockScreenAttempts < 3;
      if (__DEV__) console.warn('Lock screen controls unavailable:', error instanceof Error ? error.message : 'Unknown error');
    }
    // Android can log a service binding failure and return normally. SDK 57
    // exposes no binding confirmation, so follow up during startup even when
    // activation did not throw. Reuse the player and latest track metadata.
    if (this.lockScreenAttempts >= 3) this.cancelLockScreenRetry();
    if (Platform.OS === 'android' && this.lockScreenAttempts < 3 && !this.lockScreenRetryTimer) {
      this.lockScreenRetryTimer = setTimeout(() => {
        this.lockScreenRetryTimer = null;
        if (!this.player || !this.lockScreenMeta) return;
        if (this.player.isLoaded) this.activateLockScreen();
        else this.lockScreenPending = true;
      }, 1000 * this.lockScreenAttempts);
    }
  }

  /**
   * Metadata-only refresh for the active lock-screen session. Cheaper and
   * safer than re-activating: re-activation on every track change can flash
   * the notification and re-request media session focus.
   */
  updateLockScreenMetadata(metadata: LockScreenMetadata): void {
    this.lockScreenMeta = metadata;
    if (!this.player) return;
    try {
      this.player.updateLockScreenMetadata({
        title: metadata.title,
        artist: metadata.artist,
        artworkUrl: metadata.artworkUrl,
        albumTitle: metadata.albumTitle ?? 'Jambh Bhakti',
      });
    } catch {
      // Not supported / not active
    }
  }

  clearLockScreenControls(): void {
    this.cancelLockScreenRetry();
    this.lockScreenMeta = null;
    this.lockScreenPending = false;
    this.lockScreenActive = false;
    if (!this.player) return;

    try {
      this.player.setActiveForLockScreen(false);
    } catch {
      // Ignore
    }
  }

  /** True while a live AudioPlayer instance exists this session. */
  hasPlayer(): boolean {
    return this.player !== null;
  }

  /** Changes for every play/pause/source/teardown intent, including sleep timers. */
  getPlaybackRevision(): number {
    return this.playRequest;
  }

  remove(): void {
    this.cancelLockScreenRetry();
    this.playRequest++;
    this.sourceRevision++;
    const player = this.player;
    this.player = null;
    try { this.statusSubscription?.remove(); } catch { /* Native emitter already released. */ }
    this.statusSubscription = null;
    if (player) {
      // Android remove() only unregisters the object. Pause/mute immediately,
      // then release its native resources rather than waiting for JS GC.
      // Each cleanup must run even if the media service was already detached.
      try { player.pause(); } catch { /* Already disposed natively. */ }
      try { player.volume = 0; } catch { /* Already disposed natively. */ }
      try { player.setActiveForLockScreen(false); } catch { /* Service detached. */ }
      try { player.remove(); } catch { /* Already unregistered. */ }
      try { player.release(); } catch { /* Already released. */ }
    }
    this.didJustFinish = false;
    this.isBuffering = false;
    this.lastError = null;
    this.lockScreenActive = false;
    this.wasNativePlaying = false;
    this.lockScreenPending = false;
    this.lockScreenMeta = null;
    this.listeners = [];
  }

  private cancelLockScreenRetry(): void {
    if (this.lockScreenRetryTimer) clearTimeout(this.lockScreenRetryTimer);
    this.lockScreenRetryTimer = null;
  }

  getPlayer(): AudioPlayer | null {
    return this.player;
  }
}

export const expoAudioService = new ExpoAudioService();
