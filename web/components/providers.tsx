"use client";

import {
  QueryClient,
  QueryClientProvider,
  dehydrate,
  hydrate,
} from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";

import { Toaster } from "@/components/ui/sonner";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useAuthStore } from "@/lib/store/useAuthStore";

/**
 * Query cache that survives a reload.
 *
 * Without this, every browser refresh re-renders the skeletons even though
 * the data was fetched seconds ago: react-query's cache lives in memory only.
 * The dehydrated cache is written to localStorage after a short debounce and
 * hydrated once on mount, so a refresh paints content immediately and then
 * revalidates in the background.
 */
const CACHE_KEY = "jambhakti:site-cache:v1";
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // 24h

function restoreCache(client: QueryClient) {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as { savedAt?: number; state?: unknown };
    if (!saved.state || !saved.savedAt || Date.now() - saved.savedAt > CACHE_MAX_AGE) {
      window.localStorage.removeItem(CACHE_KEY);
      return;
    }
    hydrate(client, saved.state as Parameters<typeof hydrate>[1]);
  } catch {
    // Corrupt or blocked storage (private mode) — start cold.
    window.localStorage.removeItem(CACHE_KEY);
  }
}

function persistCache(client: QueryClient) {
  try {
    const state = dehydrate(client, {
      shouldDehydrateQuery: (query) => query.state.status === "success",
    });
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), state }),
    );
  } catch {
    // Quota exceeded / storage disabled — in-memory cache still works.
  }
}

function QueryCachePersistence({ client }: { client: QueryClient }) {
  useEffect(() => {
    restoreCache(client);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribeCache = client.getQueryCache().subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => persistCache(client), 1_000);
    });

    // Never carry one listener's library across a sign-out.
    let previousUserId = useSiteUser.getState().user?.userId ?? null;
    const unsubscribeUser = useSiteUser.subscribe((state) => {
      const nextUserId = state.user?.userId ?? null;
      if (previousUserId && !nextUserId) {
        client.clear();
        window.localStorage.removeItem(CACHE_KEY);
      }
      previousUserId = nextUserId;
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribeCache();
      unsubscribeUser();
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
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Content changes slowly; a reload should reuse the persisted
            // cache for a minute before silently revalidating.
            staleTime: 60_000,
            gcTime: CACHE_MAX_AGE,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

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
