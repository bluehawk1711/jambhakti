"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";

import { Toaster } from "@/components/ui/sonner";
import { useAuthStore } from "@/lib/store/useAuthStore";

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
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <QueryClientProvider client={queryClient}>
        <AuthHydrator />
        {children}
        {/* Mounted once for the whole app — every toast.* call renders here. */}
        <Toaster position="bottom-right" richColors closeButton />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
