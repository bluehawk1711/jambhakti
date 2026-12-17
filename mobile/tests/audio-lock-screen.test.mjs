import assert from 'node:assert/strict';
import test from 'node:test';
import { players, modes, deferInitialization } from 'expo-audio';
import { expoAudioService as audio } from '../lib/player/ExpoAudioService.ts';
import { Platform } from 'react-native';

globalThis.__DEV__ = false;
const metadata = { title: 'Bhajan', artist: 'Singer', artworkUrl: 'https://example.com/art.jpg' };

test('canceled playback ignores a delayed audio session setup failure', async () => {
  let rejectSetup;
  deferInitialization(new Promise((_resolve, reject) => { rejectSetup = reject; }));
  audio.load('https://example.com/canceled.mp3');
  const statuses = [];
  const unsubscribe = audio.addListener((status) => statuses.push(status));
  audio.play();
  audio.pause();
  rejectSetup(new Error('Audio session unavailable'));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(statuses.length, 0, 'no error reaches the player after cancellation');
  assert.equal(players.at(-1).playing, false);
  unsubscribe();
  audio.remove();
});

test('playback waits for background session setup, and pause cancels a pending start', async () => {
  let ready;
  deferInitialization(new Promise((resolve) => { ready = resolve; }));
  audio.load('https://example.com/bhajan.mp3');
  audio.play();
  assert.equal(players.at(-1).playing, false);
  audio.pause();
  ready();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(players.at(-1).playing, false);
  assert.equal(modes.at(-1).shouldPlayInBackground, true);
  assert.equal(modes.at(-1).interruptionMode, 'doNotMix');
  audio.play();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(players.at(-1).playing, true);
  audio.remove();
});

test('loaded track activates title, artist, artwork and seek controls; source changes refresh metadata', async () => {
  audio.load('https://example.com/one.mp3');
  const player = players.at(-1);
  await audio.setActiveForLockScreen(metadata);
  assert.equal(player.activations.length, 0);
  player.emit({ isLoaded: true });
  const activation = player.activations.at(-1);
  assert.equal(activation.active, true);
  assert.deepEqual(activation.metadata, { ...metadata, albumTitle: 'Jambh Bhakti' });
  assert.deepEqual(activation.options, { showSeekForward: true, showSeekBackward: true, isLiveStream: false });
  audio.load('https://example.com/two.mp3');
  await audio.setActiveForLockScreen({ ...metadata, title: 'Next bhajan' });
  assert.equal(player.metadata.at(-1).title, 'Next bhajan');
  assert.equal(player.activations.length, 1, 'persistent media session is reused');
  audio.clearLockScreenControls();
  assert.equal(player.activations.at(-1).active, false);
  audio.remove();
});

test('transient lock screen activation failures retry on loaded status with a bounded limit', async () => {
  audio.load('https://example.com/three.mp3');
  const player = players.at(-1);
  player.activationFailures = 1;
  await audio.setActiveForLockScreen(metadata);
  player.emit({ isLoaded: true });
  player.emit({ isLoaded: true });
  assert.equal(player.activations.at(-1).active, true);
  audio.remove();

  audio.load('https://example.com/four.mp3');
  const failing = players.at(-1);
  failing.activationFailures = 100;
  await audio.setActiveForLockScreen(metadata);
  for (let i = 0; i < 10; i++) failing.emit({ isLoaded: true });
  assert.equal(failing.activationCalls, 3);
  audio.remove();
});

test('Android follows up log-only native service failures and cancels retries when cleared', async (context) => {
  const originalPlatform = Platform.OS;
  Platform.OS = 'android';
  context.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    audio.load('https://example.com/android.mp3');
    const player = players.at(-1);
    player.silentActivationFailures = 1;
    await audio.setActiveForLockScreen(metadata);
    player.emit({ isLoaded: true });
    assert.equal(player.activations.length, 0);
    context.mock.timers.tick(1000);
    assert.equal(player.activations.at(-1).active, true);
    context.mock.timers.tick(2000);
    assert.equal(player.activationCalls, 3, 'startup follow-ups are bounded');

    audio.remove();
    audio.load('https://example.com/cleared.mp3');
    const cleared = players.at(-1);
    await audio.setActiveForLockScreen(metadata);
    cleared.emit({ isLoaded: true });
    audio.clearLockScreenControls();
    const calls = cleared.activationCalls;
    context.mock.timers.tick(10000);
    assert.equal(cleared.activationCalls, calls, 'controls stay cleared');

    audio.remove();
    audio.load('https://example.com/failing.mp3');
    const failing = players.at(-1);
    failing.activationFailures = 100;
    await audio.setActiveForLockScreen(metadata);
    for (let i = 0; i < 3; i++) failing.emit({ isLoaded: true });
    context.mock.timers.tick(10000);
    assert.equal(failing.activationCalls, 3, 'loaded events and timers share the retry budget');
  } finally {
    audio.remove();
    Platform.OS = originalPlatform;
    context.mock.timers.reset();
  }
});
