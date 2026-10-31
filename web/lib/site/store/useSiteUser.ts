/**
 * Site listener auth — persisted user session for the music website.
 *
 * Deliberately separate from lib/store/useAuthStore (admin cookie session):
 * listeners sign in with user_login against api.php, admins with admin_api.php.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface SiteUser {
  userId: number;
  name: string;
  email: string;
}

interface SiteUserState {
  user: SiteUser | null;
  /** True once zustand/persist has rehydrated (guards client-only UI). */
  hydrated: boolean;
  signIn: (user: SiteUser) => void;
  signOut: () => void;
  setHydrated: () => void;
}

export const useSiteUser = create<SiteUserState>()(
  persist(
    (set) => ({
      user: null,
      hydrated: false,
      signIn: (user) => set({ user }),
      // Tell the server to revoke the token and drop the HttpOnly session
      // cookie; clearing only this store would leave a live session behind.
      signOut: () => {
        void fetch("/api/site", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method: "user_logout", params: {} }),
        }).catch(() => {
          /* best effort — the cookie is cleared server-side either way */
        });
        set({ user: null });
      },
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "jambhakti_site_user",
      partialize: (state) => ({ user: state.user }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);

/** Non-reactive read — safe inside store actions (play() auth gate). */
export const getSiteUser = () => useSiteUser.getState().user;
