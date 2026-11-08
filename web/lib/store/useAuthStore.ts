/**
 * Auth state — the HttpOnly cookie is the only source of truth for the
 * session; the admin profile is cached in localStorage so a reload paints the
 * shell instantly (validated against `action=me` by AuthGuard).
 *
 * There is deliberately no token in this store: page script cannot read the
 * session cookie, and sign-in/sign-out are performed by the BFF.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Admin } from "@/lib/types";

interface AuthState {
  admin: Admin | null;
  /** True once the store has rehydrated from localStorage. */
  hydrated: boolean;
  signIn: (admin: Admin) => void;
  signOut: () => void;
  setAdmin: (admin: Admin) => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      admin: null,
      hydrated: false,
      signIn: (admin) => set({ admin }),
      signOut: () => set({ admin: null }),
      setAdmin: (admin) => set({ admin }),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "jambhakti_admin",
      partialize: (state) => ({ admin: state.admin }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);
