import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../lib/api/apiMethods.ts';
import { setApiAuthToken } from '../lib/api/api.ts';
import { createProfileChanges, mergeSavedProfile } from '../lib/profile/profileUpdates.ts';
import { saveProfileChanges } from '../lib/profile/saveProfile.ts';
import { useAuthStore } from '../lib/store/useAuthStore.ts';

const initial = { name: 'Listener', email: 'listener@example.com', phone: '+91 82391 03970' };
const session = 'c'.repeat(64);
let request;
let response = {};
let releaseResponse = null;
globalThis.fetch = async (_url, init) => {
  const encoded = new URLSearchParams(String(init.body)).get('data');
  request = JSON.parse(Buffer.from(decodeURIComponent(encoded), 'base64').toString());
  if (releaseResponse) await new Promise((resolve) => { releaseResponse(resolve); });
  return new Response(JSON.stringify({ ONLINE_MP3: [{ success: '1', msg: 'Saved', user_id: '7', ...initial, ...response }] }));
};

await new Promise((resolve) => setTimeout(resolve, 25));

test('name-only edits omit unchanged phone, email and password', async () => {
  const changes = createProfileChanges(initial, { ...initial, name: 'New name' }, '');
  assert.deepEqual(changes, { name: 'New name' });
  setApiAuthToken(session);
  await api.updateProfile('7', changes);
  assert.equal(request.name, 'New name');
  assert.equal(request.token, session);
  for (const field of ['email', 'phone', 'password']) assert.equal(field in request, false);
});

test('phone edits and explicit clears are preserved without changing the password', async () => {
  let changes = createProfileChanges(initial, { ...initial, phone: '+91 98765 43210' }, '');
  assert.deepEqual(changes, { phone: '+91 98765 43210' });
  await api.updateProfile('7', changes);
  assert.equal(request.phone, '+91 98765 43210');
  assert.equal('password' in request, false);
  changes = createProfileChanges(initial, { ...initial, phone: '' }, '');
  assert.deepEqual(changes, { phone: '' });
  await api.updateProfile('7', changes);
  assert.equal(request.phone, '');
});

test('nonempty password input is exact and an empty password is omitted by the API too', async () => {
  const password = '  new password  ';
  const changes = createProfileChanges(initial, initial, password);
  assert.deepEqual(changes, { password });
  await api.updateProfile('7', changes);
  assert.equal(request.password, password);
  await api.updateProfile('7', { phone: '1234567890', password: '' });
  assert.equal('password' in request, false);
});

test('saved profile retains phone and avatar, and uses canonical saved values', () => {
  const user = { id: '7', ...initial, avatarUrl: 'https://example.com/photo.jpg' };
  assert.equal(mergeSavedProfile(user, { name: 'New name' }, {}).phone, initial.phone);
  assert.equal(mergeSavedProfile(user, { phone: '' }, {}).phone, '');
  const saved = mergeSavedProfile(user, { phone: '1234567890' }, { phone: '+91 12345 67890', name: 'Canonical' });
  assert.equal(saved.phone, '+91 12345 67890');
  assert.equal(saved.name, 'Canonical');
  assert.equal(saved.avatarUrl, user.avatarUrl);
  assert.equal('password' in saved, false);
});

test('unchanged or whitespace-only normal field edits do not create a save payload', () => {
  assert.deepEqual(createProfileChanges(initial, { ...initial, name: ' Listener ' }, ''), {});
});

test('save service persists the canonical phone in auth without rotating an unchanged password', async () => {
  useAuthStore.getState().login({ id: '7', ...initial }, session);
  response = { phone: '+91 98765 43210' };
  const result = await saveProfileChanges('7', { phone: '+91 98765 43210' });
  assert.equal(result.status, 'saved');
  assert.equal(useAuthStore.getState().user.phone, response.phone);
  assert.equal(useAuthStore.getState().token, session);
});

test('password-save completion rotates the global session without relying on a mounted editor', async () => {
  const rotated = 'd'.repeat(64);
  response = { token: rotated, password_changed: true };
  const operation = saveProfileChanges('7', { password: 'new password' });
  // No screen callback is involved: the save owns its successful session update.
  await operation;
  assert.equal(useAuthStore.getState().token, rotated);
});

test('a delayed save cannot overwrite another account or its session', async () => {
  let complete;
  releaseResponse = (resolve) => { complete = resolve; };
  response = { token: 'e'.repeat(64) };
  const pending = saveProfileChanges('7', { password: 'new password' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  useAuthStore.getState().login({ id: '8', name: 'Other', email: 'other@example.com' }, 'f'.repeat(64));
  complete();
  assert.equal((await pending).status, 'stale');
  assert.equal(useAuthStore.getState().userId, '8');
  assert.equal(useAuthStore.getState().token, 'f'.repeat(64));
  releaseResponse = null;
  const before = request;
  assert.equal((await saveProfileChanges('7', { phone: '' })).status, 'stale');
  assert.equal(request, before, 'stale account does not make an authenticated request');
});

test('remounting the editor cannot start a second save while the first is pending', async () => {
  useAuthStore.getState().login({ id: '7', ...initial }, session);
  let complete;
  releaseResponse = (resolve) => { complete = resolve; };
  response = { token: 'd'.repeat(64) };
  const first = saveProfileChanges('7', { password: 'first new password' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const firstRequest = request;
  await assert.rejects(saveProfileChanges('7', { password: 'second new password' }), /still being saved/);
  assert.equal(request, firstRequest, 'only one password rotation reaches the server');
  complete();
  assert.equal((await first).status, 'saved');
  releaseResponse = null;
  response = { phone: '1234567890' };
  assert.equal((await saveProfileChanges('7', { phone: '1234567890' })).status, 'saved', 'completed saves release the account guard');
});
