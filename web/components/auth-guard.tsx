"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { apiGet, getAuthToken } from "@/lib/api";
import { useAuthStore } from "@/lib/store/useAuthStore";
import type { Admin } from "@/lib/types";

/**
 * Client-side auth gate for admin routes.
 * Cookie = source of truth; `action=me` validates the token server-side and
 * refreshes the cached profile (a dead token 401s → api layer redirects).
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const setAdmin = useAuthStore((s) => s.setAdmin);
  const [allowed, setAllowed] = useState(false);

  const hasToken = getAuthToken();

  useEffect(() => {
    if (!hydrated) return;
    if (!getAuthToken()) {
      router.replace("/login");
      return;
    }
    setAllowed(true);
  }, [hydrated, router]);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<{ admin: Admin }>("me"),
    enabled: allowed,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data?.admin) setAdmin(meQuery.data.admin);
  }, [meQuery.data, setAdmin]);

  if (!allowed || !hasToken) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  // Keeps `allowed` honest if the cookie disappears on another tab.
  return <>{children}</>;
}
