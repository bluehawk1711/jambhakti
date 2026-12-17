import assert from 'node:assert/strict';
import test from 'node:test';
import { ListeningTimeTracker } from '../lib/player/ListeningTimeTracker.ts';
import { recordListeningTime, resetListeningTime, getCurrentListeningStats, flushListeningTime } from '../lib/player/listeningStats.ts';
import { clearRecentPlays, getListeningStats } from '../lib/db/database.ts';
import { failListeningWrites } from 'expo-sqlite';

globalThis.__DEV__ = false;
const sample = (position, seconds, overrides = {}) => ({
  userId: 'listener', trackId: 'song', position, timestamp: seconds * 1000,
  playing: true, buffering: false, rate: 1, ...overrides,
});

test('listening time uses confirmed progress without relying on song duration', () => {
  const tracker = new ListeningTimeTracker();
  assert.equal(tracker.sample(sample(0, 0)), null);
  assert.deepEqual(tracker.sample(sample(10, 10)), { userId: 'listener', seconds: 10 });
  assert.equal(tracker.sample(sample(10, 20)), null, 'no progress is not listening');
});

test('paused and buffering intervals do not count', () => {
  const tracker = new ListeningTimeTracker();
  tracker.sample(sample(0, 0));
  assert.equal(tracker.sample(sample(5, 5, { playing: false })).seconds, 5);
  assert.equal(tracker.sample(sample(5, 100)), null, 'pause duration excluded on resume');
  assert.equal(tracker.sample(sample(6, 101)).seconds, 1);
  tracker.sample(sample(7, 102, { buffering: true }));
  assert.equal(tracker.sample(sample(7, 200)), null);
  assert.equal(tracker.sample(sample(8, 201)).seconds, 1);
});

test('seeking, source reloads and account switches cannot inflate listening time', () => {
  const tracker = new ListeningTimeTracker();
  tracker.sample(sample(0, 0));
  assert.equal(tracker.sample(sample(120, 1)), null, 'forward seek excluded');
  assert.equal(tracker.sample(sample(121, 2)).seconds, 1);
  assert.equal(tracker.sample(sample(5, 3)), null, 'backward seek excluded');
  assert.equal(tracker.sample(sample(6, 4)).seconds, 1);
  assert.equal(tracker.sample(sample(7, 5, { userId: 'other' })), null);
  assert.equal(tracker.sample(sample(8, 6, { userId: null })), null);
  assert.equal(tracker.sample(sample(9, 7, { trackId: 'next' })), null);
  tracker.reset();
  assert.equal(tracker.sample(sample(20, 8)), null, 'reload resets progress baseline');
});

test('playback speed and status jitter do not overcount wall clock listening time', () => {
  const tracker = new ListeningTimeTracker();
  tracker.sample(sample(0, 0, { rate: 2 }));
  assert.equal(tracker.sample(sample(20, 10, { rate: 2 })).seconds, 10);
  tracker.reset();
  tracker.sample(sample(0, 0));
  assert.equal(tracker.sample(sample(0.75, 0.5)).seconds, 0.5);
});

test('profile reads flush partial batches into SQLite and survive clearing recent history', async () => {
  resetListeningTime();
  recordListeningTime(sample(0, 0, { userId: 'profile-user' }));
  recordListeningTime(sample(9, 9, { userId: 'profile-user' }));
  assert.equal((await getCurrentListeningStats('profile-user')).seconds, 9);
  assert.equal((await getListeningStats('profile-user')).seconds, 9, 'seconds are persisted, not just in memory');
  await clearRecentPlays();
  assert.equal((await getCurrentListeningStats('profile-user')).seconds, 9);
  resetListeningTime();
});

test('totals are isolated by account and paused playback flushes the current batch', async () => {
  recordListeningTime(sample(0, 0, { userId: 'second-user' }));
  recordListeningTime(sample(60, 60, { userId: 'second-user' }));
  recordListeningTime(sample(61, 61, { userId: 'second-user', playing: false }));
  await flushListeningTime();
  assert.equal((await getListeningStats('second-user')).seconds, 61);
  assert.equal((await getListeningStats('profile-user')).seconds, 9);
  assert.equal((await getCurrentListeningStats('new-user')).seconds, 0);
  resetListeningTime();
});

test('failed writes retain listening time and concurrent reads do not count a batch twice', async () => {
  recordListeningTime(sample(0, 0, { userId: 'retry-user' }));
  recordListeningTime(sample(5, 5, { userId: 'retry-user' }));
  failListeningWrites(1);
  await assert.rejects(flushListeningTime(), /Temporary database failure/);
  const results = await Promise.all([
    getCurrentListeningStats('retry-user'), getCurrentListeningStats('retry-user'),
  ]);
  assert.deepEqual(results.map((stats) => stats.seconds), [5, 5]);
  resetListeningTime();
});
