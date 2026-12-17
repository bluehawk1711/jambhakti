export const players = [];
export const modes = [];
let initialization = Promise.resolve();
export function deferInitialization(promise) { initialization = promise; }
export function setAudioModeAsync(mode) { modes.push(mode); return initialization; }
export function createAudioPlayer(source) {
  const callbacks = [];
  const player = {
    source, isLoaded: false, playing: false, volume: 1, currentTime: 0, duration: 180,
    activations: [], metadata: [], activationFailures: 0, silentActivationFailures: 0, activationCalls: 0,
    replacements: [],
    replace(next) { this.replacements.push(next); this.source = next; this.isLoaded = false; },
    addListener(_event, callback) {
      callbacks.push(callback);
      return { remove() { const index = callbacks.indexOf(callback); if (index >= 0) callbacks.splice(index, 1); } };
    },
    emit(status = {}) {
      this.isLoaded = status.isLoaded ?? this.isLoaded;
      this.playing = status.playing ?? this.playing;
      callbacks.forEach((callback) => callback({ isLoaded: this.isLoaded, playing: this.playing, isBuffering: false, didJustFinish: false, ...status }));
    },
    play() { this.playing = true; },
    pause() { this.playing = false; },
    remove() { this.removed = true; },
    release() { this.released = true; },
    seekTo(position) { this.currentTime = position; },
    setActiveForLockScreen(active, metadata, options) {
      this.activationCalls++;
      if (this.activationFailures-- > 0) throw new Error('Service still binding');
      if (this.silentActivationFailures-- > 0) return;
      this.activations.push({ active, metadata, options });
    },
    updateLockScreenMetadata(metadata) { this.metadata.push(metadata); },
  };
  players.push(player);
  return player;
}
