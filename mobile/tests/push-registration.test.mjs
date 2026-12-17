import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../lib/api/apiMethods.ts';
import { setApiAuthToken } from '../lib/api/api.ts';
import { useAuthStore } from '../lib/store/useAuthStore.ts';
import { setCurrentPushToken } from '../lib/push/token.ts';

const SESSION = 'a'.repeat(64);
const DEVICE = 'native-fcm-device-token:example';
const requests = [];
let success = '1';

globalThis.fetch = async (_url, init) => {
  const encoded = new URLSearchParams(String(init.body)).get('data');
  requests.push(JSON.parse(Buffer.from(decodeURIComponent(encoded), 'base64').toString()));
  return new Response(JSON.stringify({ ONLINE_MP3: [{ success, msg: success === '1' ? 'Saved' : 'Database unavailable' }] }));
};

await new Promise((resolve) => setTimeout(resolve, 25));

test('native push token and authenticated session both survive request signing', async () => {
  setApiAuthToken(SESSION);
  await api.savePushToken('7', DEVICE, 'android');
  const payload = requests.at(-1);
  assert.equal(payload.token, SESSION);
  assert.equal(payload.push_token, DEVICE);
  assert.equal(payload.user_id, '7');
  assert.equal(payload.platform, 'android');
});

test('server-declared registration failure is retryable, not treated as saved', async () => {
  success = '0';
  await assert.rejects(() => api.savePushToken('7', DEVICE, 'android'), /Database unavailable/);
  success = '1';
});

test('deleting a device preserves session authentication', async () => {
  await api.deletePushToken('7', DEVICE);
  const payload = requests.at(-1);
  assert.equal(payload.method_name, 'delete_push_token');
  assert.equal(payload.token, SESSION);
  assert.equal(payload.push_token, DEVICE);
});

test('logout removes this device using its native token before session revocation', async () => {
  requests.length = 0;
  useAuthStore.getState().login({ id: '7', name: 'Listener', email: 'listener@example.com' }, SESSION);
  setCurrentPushToken(DEVICE);
  useAuthStore.getState().logout();
  await new Promise((resolve) => setTimeout(resolve, 25));
  const removal = requests.find((payload) => payload.method_name === 'delete_push_token');
  assert.equal(removal.token, SESSION);
  assert.equal(removal.push_token, DEVICE);
  assert.ok(requests.find((payload) => payload.method_name === 'user_logout'));
});
