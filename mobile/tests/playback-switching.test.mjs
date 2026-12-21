import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { players } from 'expo-audio';

globalThis.__DEV__ = false;
const { usePlayerStore } = await import('../lib/store/usePlayerStore.ts');
const { useAuthStore } = await import('../lib/store/useAuthStore.ts');
const { expoAudioService: audio } = await import('../lib/player/ExpoAudioService.ts');
const { initPlaybackController, destroyPlaybackController, playbackController, recoverWithFreshUrl } = await import('../lib/player/playbackController.ts');
await new Promise((resolve) => setTimeout(resolve, 25));

const song = (id, uri = `https://example.com/${id}.mp3`) => ({ id, apiId: Number(id), title: `Bhajan ${id}`, artist: 'Singer', uri });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(track = song('1')) {
  useAuthStore.getState().login({ id: '7', name: 'Listener', email: 'listener@example.com' }, 'a'.repeat(64));
  initPlaybackController();
  usePlayerStore.getState().playSong(track);
  return players.at(-1);
}

afterEach(() => {
  destroyPlaybackController();
  audio.remove();
  usePlayerStore.getState().clearQueue();
});

test('buffering position, duration and settings updates do not reload the selected source', async () => {
  const player = setup();
  const store = usePlayerStore.getState();
  store.setDuration(180);
  store.setPosition(0.25);
  store.setVolume(0.5);
  store.setRate(1.25);
  store.addToQueue([song('2')]);
  assert.equal(player.replacements.length, 0);
  assert.equal(players.at(-1), player);
  store.playSong(song('1'));
  assert.equal(player.replacements.length, 1, 'explicit replay still reloads');
  store.playSong(song('2'));
  assert.equal(player.replacements.length, 2);
  await tick();
  assert.equal(players.filter((candidate) => candidate.playing).length, 1);
});

test('teardown silences and releases the old native player before a new one starts', async () => {
  const old = setup();
  await tick();
  assert.equal(old.playing, true);
  audio.remove();
  assert.equal(old.playing, false);
  assert.equal(old.volume, 0);
  assert.equal(old.released, true);
  audio.load('https://example.com/new.mp3');
  audio.play();
  await tick();
  assert.equal(players.filter((candidate) => candidate.playing).length, 1);
});

for (const action of ['pause', 'native-pause', 'stop', 'category', 'same-song-new-url', 'session-change']) {
  test(`delayed signed-URL recovery cannot override ${action}`, async () => {
    const track = song('1', 'https://example.com/stream.php?token=expired');
    const player = setup(track);
    await tick();
    player.emit({ isLoaded: true, playing: true });
    let respond;
    globalThis.fetch = async () => new Promise((resolve) => { respond = resolve; });
    const recovery = recoverWithFreshUrl(usePlayerStore.getState().getCurrentTrack());
    await tick();
    assert.ok(respond, 'refresh request is pending');
    if (action === 'pause') playbackController.pause();
    if (action === 'native-pause') player.emit({ isLoaded: true, playing: false });
    if (action === 'stop') playbackController.stopAndClear();
    if (action === 'category') usePlayerStore.getState().playSong(song('2'));
    if (action === 'same-song-new-url') usePlayerStore.getState().playSong(song('1', 'https://example.com/new-selection.mp3'));
    if (action === 'session-change') useAuthStore.getState().login({ id: '8', name: 'Other', email: 'other@example.com' }, 'b'.repeat(64));
    const replacements = player.replacements.length;
    respond(new Response(JSON.stringify({ ONLINE_MP3: [{ id: 1, mp3_title: 'Old bhajan', mp3_url: 'https://example.com/fresh.mp3' }] })));
    assert.equal(await recovery, false);
    assert.equal(player.replacements.length, replacements, 'late recovery did not replace audio');
    if (action === 'pause' || action === 'native-pause' || action === 'stop') assert.equal(player.playing, false);
  });
}

test('failed recovery fallback cannot replay a newer selection of the same song', async () => {
  const track = song('1', 'https://example.com/stream.php?token=expired');
  const player = setup(track);
  await tick();
  let respond;
  globalThis.fetch = async () => new Promise((resolve) => { respond = resolve; });
  playbackController.retry();
  await tick();
  usePlayerStore.getState().playSong(song('1', 'https://example.com/current.mp3'));
  const replacements = player.replacements.length;
  respond(new Response(JSON.stringify({ ONLINE_MP3: [] })));
  await tick();
  assert.equal(player.replacements.length, replacements);
  assert.equal(player.source.uri, 'https://example.com/current.mp3');
});

test('late source replacement errors and removed player events cannot affect a new source', async () => {
  const player = setup();
  await tick();
  let rejectReplacement;
  const replace = player.replace;
  player.replace = () => new Promise((_resolve, reject) => { rejectReplacement = reject; });
  audio.load('https://example.com/old-pending.mp3');
  player.replace = replace;
  audio.load('https://example.com/current.mp3');
  rejectReplacement(new Error('Old source failed'));
  await tick();
  assert.equal(audio.getPlaybackStatus().error, null);
  assert.equal(player.source.uri, 'https://example.com/current.mp3');
  audio.remove();
  audio.load('https://example.com/new-player.mp3');
  player.emit({ error: 'Late old-player error', isLoaded: true });
  assert.equal(audio.getPlaybackStatus().error, null);
});

test('automatic recovery is bounded for a broken refreshed stream', async () => {
  setup(song('1', 'https://example.com/stream.php?token=expired'));
  await tick();
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return new Response(JSON.stringify({ ONLINE_MP3: [{ id: 1, mp3_title: 'Bhajan', mp3_url: 'https://example.com/stream.php?token=fresh' }] }));
  };
  assert.equal(await recoverWithFreshUrl(usePlayerStore.getState().getCurrentTrack()), true);
  assert.equal(await recoverWithFreshUrl(usePlayerStore.getState().getCurrentTrack()), false);
  assert.equal(requests, 1);
});
