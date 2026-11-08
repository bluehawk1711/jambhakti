"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/lib/store/useAuthStore";
import type { Admin } from "@/lib/types";

/**
 * Client-side auth gate for admin routes.
 *
 * The session cookie is HttpOnly, so this cannot check for a token directly.
 * Instead `action=me` is the authority: it validates the session server-side
 * and refreshes the cached profile. A dead session 401s, the BFF clears the
 * cookie, and the API layer sends the visitor to /login.
 *
 * Children render only after `me` succeeds, so no admin UI paints for a
 * session the server has not confirmed.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const setAdmin = useAuthStore((s) => s.setAdmin);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<{ admin: Admin }>("me"),
    enabled: hydrated,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data?.admin) setAdmin(meQuery.data.admin);
  }, [meQuery.data, setAdmin]);

  useEffect(() => {
    if (meQuery.isError) router.replace("/login");
  }, [meQuery.isError, router]);

  if (!meQuery.isSuccess) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return <>{children}</>;
}
