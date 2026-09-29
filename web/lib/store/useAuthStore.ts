/**
 * Auth state — the cookie is the source of truth for the token; the admin
 * profile is cached in localStorage so a reload paints the shell instantly
 * (validated against `action=me` by AuthHydrator).
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { clearAuthToken, getAuthToken, setAuthToken } from "@/lib/api";
import type { Admin } from "@/lib/types";

interface AuthState {
  admin: Admin | null;
  /** True once the store has rehydrated from localStorage. */
  hydrated: boolean;
  signIn: (token: string, admin: Admin) => void;
  signOut: () => void;
  setAdmin: (admin: Admin) => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      admin: null,
      hydrated: false,
      signIn: (token, admin) => {
        setAuthToken(token);
        set({ admin });
      },
      signOut: () => {
        clearAuthToken();
        set({ admin: null });
      },
      setAdmin: (admin) => set({ admin }),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "jambhakti_admin",
      partialize: (state) => ({ admin: state.admin }),
      onRehydrateStorage: () => (state) => {
        // No cookie (cleared elsewhere / expired) => stale profile is meaningless.
        if (state && !getAuthToken()) {
          state.admin = null;
        }
        state?.setHydrated();
      },
    },
  ),
);

/** Convenience: current token presence without subscribing to the store. */
export const hasSession = () => getAuthToken() !== null;

export { clearAuthToken, getAuthToken, setAuthToken };
