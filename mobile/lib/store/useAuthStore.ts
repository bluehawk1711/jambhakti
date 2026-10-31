import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, setApiAuthToken, setAuthExpiredHandler } from "@/lib/api/api";

/**
 * A real session token is 64 hex chars (bin2hex(random_bytes(32)) server
 * side). Anything else — notably the `String(user_id)` that older builds
 * stored in this field — is rejected by the backend, so treat it as absent.
 */
function isSessionToken(t: unknown): t is string {
  return typeof t === "string" && /^[0-9a-f]{64}$/.test(t);
}

interface User {
  id: string;
  name: string;
  email: string;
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
        const current = useAuthStore.getState().token;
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
      storage: createJSONStorage(() => AsyncStorage),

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
      // userId (e.g. providers/onesignal-provider.tsx) fired with no token
      // attached. merge() runs before set(), so there is no such window.
      merge: (persisted, current) => {
        const s = (persisted ?? {}) as Partial<AuthState>;
        const token = isSessionToken(s.token) ? s.token : null;
        setApiAuthToken(token);
        return {
          ...current,
          ...s,
          token,
          // A persisted session with no usable token is not authenticated.
          isAuthenticated: Boolean(token) && Boolean(s.user),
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
