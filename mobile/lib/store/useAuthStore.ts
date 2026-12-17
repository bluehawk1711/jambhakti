import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { apiRequest, setApiAuthToken, setAuthExpiredHandler } from "@/lib/api/api";
import { getCurrentPushToken } from "@/lib/push/token";

/**
 * A real session token is 64 hex chars (bin2hex(random_bytes(32)) server
 * side). Anything else — notably the `String(user_id)` that older builds
 * stored in this field — is rejected by the backend, so treat it as absent.
 */
function isSessionToken(t: unknown): t is string {
  return typeof t === "string" && /^[0-9a-f]{64}$/.test(t);
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  /** Google profile photo (https URL); absent for password accounts. */
  avatarUrl?: string;
}

interface AuthState {
  user: User | null;
  userId: string | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: User, token: string) => void;
  register: (user: User, token: string) => void;
  logout: () => void;
  setUser: (user: User) => void;
  setUserId: (userId: string) => void;
  setUserName: (name: string) => void;
  setUserEmail: (email: string) => void;
  setLoading: (loading: boolean) => void;
}

/**
 * Persistence for the auth blob (user profile + 30-day session token).
 *
 * The token used to live in AsyncStorage, which is plaintext on disk: anything
 * that can read the app's data directory (root, adb backup, a debug build)
 * walked away with a live Redis-era-equivalent session. SecureStore puts it in
 * the Android Keystore / iOS Keychain, encrypted at rest and gated by the
 * device unlock.
 *
 * Web has no SecureStore, so there it falls back to AsyncStorage (the site
 * itself keeps its session in an HttpOnly cookie and never persists a token
 * in page storage).
 *
 * Existing installs migrate transparently: the first read moves the legacy
 * AsyncStorage blob into the keystore and deletes the plaintext copy.
 */
const authStorage = {
  async getItem(name: string): Promise<string | null> {
    if (Platform.OS === "web") return AsyncStorage.getItem(name);
    try {
      const secure = await SecureStore.getItemAsync(name);
      if (secure !== null) return secure;

      const legacy = await AsyncStorage.getItem(name);
      if (legacy !== null) {
        await SecureStore.setItemAsync(name, legacy);
        await AsyncStorage.removeItem(name);
      }
      return legacy;
    } catch {
      // Keystore unavailable (simulator quirk, device without lockscreen
      // support) — never make sign-in impossible over storage hardening.
      return AsyncStorage.getItem(name);
    }
  },

  async setItem(name: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(name, value);
      return;
    }
    try {
      await SecureStore.setItemAsync(name, value);
      // Do not leave a stale plaintext copy behind after an upgrade.
      await AsyncStorage.removeItem(name);
    } catch {
      await AsyncStorage.setItem(name, value);
    }
  },

  async removeItem(name: string): Promise<void> {
    try {
      if (Platform.OS !== "web") await SecureStore.deleteItemAsync(name);
    } catch {
      // Ignore — the AsyncStorage delete below is the fallback path.
    }
    await AsyncStorage.removeItem(name);
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      userId: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      // setApiAuthToken keeps lib/api/api.ts in step: it attaches the token
      // to any request that carries a user_id. Without it the backend answers
      // success = -3 ("Session expired") for every authenticated call.
      login: (user, token) => {
        setApiAuthToken(token);
        set({ user, token, userId: user.id, isAuthenticated: true, isLoading: false });
      },
      register: (user, token) => {
        setApiAuthToken(token);
        set({ user, token, userId: user.id, isAuthenticated: true, isLoading: false });
      },
      logout: () => {
        // Revoke server-side first (fire-and-forget): clearing only local
        // state leaves the token usable for its full 30-day TTL, so a token
        // copied off the device survives "Log out". Failure is non-fatal —
        // the local session is cleared either way.
        const { token: current, userId } = useAuthStore.getState();
        const pushToken = getCurrentPushToken();
        if (isSessionToken(current) && userId && pushToken) {
          // Remove only this device; other devices keep their subscriptions.
          void apiRequest("delete_push_token", {
            user_id: userId,
            push_token: pushToken,
          }).catch(() => {});
        }
        if (isSessionToken(current)) {
          void apiRequest("user_logout", { token: current }).catch(() => {});
        }
        setApiAuthToken(null);
        set({ user: null, userId: null, token: null, isAuthenticated: false, isLoading: false });
      },
      setUser: (user) => set({ user }),
      setUserId: (userId) => set({ userId }),
      setUserName: (name) => set((state) => ({ user: state.user ? { ...state.user, name } : null })),
      setUserEmail: (email) => set((state) => ({ user: state.user ? { ...state.user, email } : null })),
      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => authStorage),

      // v1 -> v2: before session tokens existed, login.tsx stored
      // String(user_id) in `token`. Feeding that to the API layer makes every
      // authenticated call fail, so drop it and let the user sign in again.
      version: 2,
      migrate: (persisted, from) => {
        const s = (persisted ?? {}) as Partial<AuthState>;
        if (from < 2 && !isSessionToken(s.token)) {
          return { ...s, user: null, userId: null, token: null, isAuthenticated: false };
        }
        return s;
      },

      // The token must reach the API layer BEFORE any component can observe
      // `userId`. onRehydrateStorage runs after set() and after an awaited
      // AsyncStorage round-trip, which left a window where effects keyed on
      // userId (e.g. the push provider) fired with no token
      // attached. merge() runs before set(), so there is no such window.
      merge: (persisted, current) => {
        const s = (persisted ?? {}) as Partial<AuthState>;
        const token = isSessionToken(s.token) ? s.token : null;
        setApiAuthToken(token);

        // No usable token means no session: drop the persisted user/userId too.
        // Keeping a userId without a token makes the API send `user_id` with no
        // `token`, which the backend answers with HTTP 401 (success -3) — one
        // failed call per screen on every cold start until the user signs in.
        if (!token) {
          return {
            ...current,
            user: null,
            userId: null,
            token: null,
            isAuthenticated: false,
          } as AuthState;
        }

        return {
          ...current,
          ...s,
          token,
          isAuthenticated: Boolean(s.user),
        } as AuthState;
      },
    }
  )
);

// When the backend rejects our token (success = -3), clear the session so the
// app routes back to login rather than retrying authenticated calls forever.
setAuthExpiredHandler(() => {
  useAuthStore.getState().logout();
});
