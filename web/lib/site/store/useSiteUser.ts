/**
 * Site listener auth — persisted user session for the music website.
 *
 * Deliberately separate from lib/store/useAuthStore (admin cookie session):
 * listeners sign in with user_login against api.php, admins with admin_api.php.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { setSiteAuthExpiredHandler } from "@/lib/site/api";

export interface SiteUser {
  userId: number;
  name: string;
  email: string;
  /** Google profile photo (https URL); absent for password accounts. */
  avatarUrl?: string;
  /**
   * Stored phone number. The login response does not carry it, so it is
   * filled in from `user_profile` when the edit form loads and written back
   * after a successful save — the field must never start blank for a user
   * who already has one on file.
   */
  phone?: string;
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

/**
 * Expired session (backend success = -3): the proxy has already cleared the
 * HttpOnly cookie, so keeping the persisted user only makes the site worse.
 * Every page keys its queries on `user?.userId`, and a user_id without a valid
 * token is rejected with 401 — the lists would stay stuck in an error state.
 * Dropping the user here flips those pages to their anonymous query (or the
 * sign-in prompt) and the data loads again.
 */
setSiteAuthExpiredHandler(() => {
  if (useSiteUser.getState().user) {
    // Local only: the token is already dead, so there is nothing to revoke.
    useSiteUser.setState({ user: null });
  }
});

/** Non-reactive read — safe inside store actions (play() auth gate). */
export const getSiteUser = () => useSiteUser.getState().user;
