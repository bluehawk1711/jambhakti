/**
 * Expired-token sign-out regression test.
 *
 * Guards the contract between lib/api/api.ts and lib/store/useAuthStore.ts:
 * when the backend answers `success: -3` ("Session expired"), the API layer
 * must drop the in-memory token AND notify the auth store, so the app routes
 * back to login instead of retrying a dead session forever. Other negative
 * codes (bad signature, disabled account) must NOT sign the listener out.
 *
 * Runs on Node's built-in test runner (no RN/Jest toolchain):
 *   npm run test:session
 */

import assert from "node:assert/strict";
import test from "node:test";

const SESSION_TOKEN = "a".repeat(64);
const USER = { id: "7", name: "Listener", email: "listener@example.com" };

/** Requests the code under test actually sent, decoded back to payloads. */
let requests = [];

function envelope(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Decode the base64 `data` form field the API layer posts. */
function decodeRequest(init) {
  const raw = new URLSearchParams(String(init.body)).get("data") ?? "";
  return JSON.parse(Buffer.from(decodeURIComponent(raw), "base64").toString("utf-8"));
}

/** Route mocked responses by API method. */
function mockBackend(handlers) {
  globalThis.fetch = async (_url, init) => {
    const payload = decodeRequest(init);
    requests.push(payload);
    const handler = handlers[payload.method_name];
    if (!handler) throw new Error(`Unexpected API call: ${payload.method_name}`);
    return handler(payload);
  };
}

const api = await import("../lib/api/api.ts");
const { useAuthStore } = await import("../lib/store/useAuthStore.ts");

// Let zustand/persist finish its async rehydrate so it cannot overwrite state
// the test sets up afterwards.
await new Promise((resolve) => setTimeout(resolve, 25));

test("expired token (-3) signs the listener out", async () => {
  requests = [];
  mockBackend({
    user_profile: () =>
      envelope(
        { ONLINE_MP3: [{ success: -3, msg: "Session expired. Please sign in again." }] },
        401,
      ),
    user_logout: () => envelope({ ONLINE_MP3: [{ success: "1", msg: "Logged out" }] }),
  });

  api.setApiAuthToken(SESSION_TOKEN);
  useAuthStore.getState().login(USER, SESSION_TOKEN);
  assert.equal(useAuthStore.getState().isAuthenticated, true);

  await assert.rejects(
    () => api.apiRequest("user_profile", { user_id: USER.id }),
    (error) => {
      assert.equal(error.name, "ApiRequestError");
      assert.equal(error.success, -3);
      assert.match(error.message, /Session expired/i);
      return true;
    },
  );

  // logout() revokes the token fire-and-forget; let that settle.
  await new Promise((resolve) => setTimeout(resolve, 25));

  const profile = requests.find((r) => r.method_name === "user_profile");
  assert.ok(profile, "profile request was sent");
  assert.equal(profile.token, SESSION_TOKEN, "request carried the session token");
  assert.equal(profile.user_id, USER.id);
  assert.equal(profile.package_name, "com.jambhbhakti.app");

  assert.equal(api.getApiAuthToken(), null, "in-memory token cleared");
  const state = useAuthStore.getState();
  assert.equal(state.token, null, "stored token cleared");
  assert.equal(state.user, null, "user cleared");
  assert.equal(state.userId, null, "userId cleared");
  assert.equal(state.isAuthenticated, false, "not authenticated");

  // Exactly one revoke attempt: the handler must not loop on itself.
  const revokes = requests.filter((r) => r.method_name === "user_logout");
  assert.ok(revokes.length <= 1, `revoked ${revokes.length} times`);
});

test("other API rejections leave the session alone", async () => {
  requests = [];
  mockBackend({
    user_profile: () =>
      envelope({ ONLINE_MP3: [{ success: -1, msg: "Invalid sign salt" }] }),
  });

  api.setApiAuthToken(SESSION_TOKEN);
  useAuthStore.getState().login(USER, SESSION_TOKEN);

  await assert.rejects(
    () => api.apiRequest("user_profile", { user_id: USER.id }),
    (error) => error.success === -1,
  );

  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(api.getApiAuthToken(), SESSION_TOKEN, "token kept");
  assert.equal(useAuthStore.getState().isAuthenticated, true, "still signed in");
  assert.equal(useAuthStore.getState().userId, USER.id);
});

test("token is only attached to calls that claim a user_id", async () => {
  requests = [];
  mockBackend({
    home: () => envelope({ ONLINE_MP3: { trending_songs: [] } }),
    user_profile: () => envelope({ ONLINE_MP3: [{ success: "1", user_id: USER.id }] }),
  });

  api.setApiAuthToken(SESSION_TOKEN);
  useAuthStore.getState().login(USER, SESSION_TOKEN);

  await api.apiRequest("home");
  await api.apiRequest("user_profile", { user_id: USER.id });

  const home = requests.find((r) => r.method_name === "home");
  const profile = requests.find((r) => r.method_name === "user_profile");
  assert.equal(home.token, undefined, "public call carries no token");
  assert.equal(profile.token, SESSION_TOKEN, "authenticated call carries the token");
});

test('an old expired-token response cannot log out a newly rotated session', async () => {
  let respond;
  mockBackend({ user_profile: () => new Promise((resolve) => { respond = resolve; }) });
  useAuthStore.getState().login(USER, SESSION_TOKEN);
  const pending = api.apiRequest('user_profile', { user_id: USER.id });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const rotated = 'b'.repeat(64);
  useAuthStore.getState().login(USER, rotated);
  respond(envelope({ ONLINE_MP3: [{ success: -3, msg: 'Old session expired' }] }, 401));
  await assert.rejects(pending, (error) => error.success === -3);
  assert.equal(api.getApiAuthToken(), rotated);
  assert.equal(useAuthStore.getState().token, rotated);
  assert.equal(useAuthStore.getState().isAuthenticated, true);
});
