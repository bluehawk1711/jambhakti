"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";

import { Toaster } from "@/components/ui/sonner";
import {
  clearPersistedQueryCache,
  persistQueryCache,
  restoreQueryCache,
} from "@/lib/query-cache";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useAuthStore } from "@/lib/store/useAuthStore";

/**
 * Writes the query cache to localStorage after a short debounce and drops it
 * whenever the signed-in identity changes.
 *
 * Persisting admin data (user lists, settings previews) is useful across a
 * reload but must never survive a sign-out or switch accounts: the next admin
 * on the same browser would see the previous one's rows for the lifetime of
 * the cached entry. Restoring/revalidating the snapshot lives here too — see
 * `lib/query-cache.ts`.
 */
function QueryCachePersistence({ client }: { client: QueryClient }) {
  useEffect(() => {
    // Restore after hydration of the server HTML, then revalidate entries that
    // are older than staleTime: `hydrate()` only updates state, and with the
    // observers already mounted it never schedules a refetch by itself.
    restoreQueryCache(client);
    void client.refetchQueries({ type: "active", stale: true });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribeCache = client.getQueryCache().subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => persistQueryCache(client), 1_000);
    });

    // Any identity transition (sign-in, sign-out, account switch) invalidates
    // the cache: query keys for admin tables do not include the admin id, so
    // keeping them would show one account's data to the next.
    const clearForIdentityChange = () => {
      client.clear();
      clearPersistedQueryCache();
    };

    let previousUserId = useSiteUser.getState().user?.userId ?? null;
    const unsubscribeUser = useSiteUser.subscribe((state) => {
      const nextUserId = state.user?.userId ?? null;
      if (nextUserId !== previousUserId) clearForIdentityChange();
      previousUserId = nextUserId;
    });

    let previousAdminId = useAuthStore.getState().admin?.id ?? null;
    const unsubscribeAdmin = useAuthStore.subscribe((state) => {
      const nextAdminId = state.admin?.id ?? null;
      if (nextAdminId !== previousAdminId) clearForIdentityChange();
      previousAdminId = nextAdminId;
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribeCache();
      unsubscribeUser();
      unsubscribeAdmin();
    };
  }, [client]);

  return null;
}

/**
 * Client providers: react-query (API cache), next-themes (dark mode)
 * and auth rehydration from the cookie/localStorage.
 */
function AuthHydrator() {
  const setAdmin = useAuthStore((s) => s.setAdmin);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  useEffect(() => {
    // zustand/persist rehydrates synchronously for localStorage, but we mark
    // hydrated here as a safety net so guards never render too early.
    setHydrated();
    void setAdmin; // identity only — no polling; `action=me` validates on demand
  }, [setAdmin, setHydrated]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          // Content changes slowly. A saved entry is reused for up to this
          // long and revalidated in the background after that.
          staleTime: 60_000,
          gcTime: 24 * 60 * 60 * 1000,
          refetchOnWindowFocus: false,
          retry: 1,
        },
      },
    });

    return client;
  });

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <QueryClientProvider client={queryClient}>
        <QueryCachePersistence client={queryClient} />
        <AuthHydrator />
        {children}
        {/* Mounted once for the whole app — every toast.* call renders here. */}
        <Toaster position="bottom-right" richColors closeButton />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
