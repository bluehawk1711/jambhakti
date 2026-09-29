"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

function readPage(param: string): number {
  if (typeof window === "undefined") return 1;
  const raw = new URLSearchParams(window.location.search).get(param);
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

/**
 * Page number synced to the URL (`?page=2`, or a custom param name).
 *
 * Writes go through the Next router so the browser back button steps through
 * pages; a popstate listener keeps the local state in sync on back/forward.
 * Other query params (e.g. `?search=` deep links) are preserved as-is.
 */
export function useUrlPage(
  param = "page",
): [number, (page: number) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const [page, setPage] = useState(() => readPage(param));

  useEffect(() => {
    const sync = () => setPage(readPage(param));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [param]);

  const goTo = useCallback(
    (next: number) => {
      const target = Math.max(1, next);
      if (target === page) return;
      setPage(target);
      const url = new URL(window.location.href);
      if (target <= 1) url.searchParams.delete(param);
      else url.searchParams.set(param, String(target));
      router.push(pathname + url.search + url.hash, { scroll: false });
    },
    [page, param, pathname, router],
  );

  return [page, goTo];
}

/**
 * Resets a page back to 1 whenever `deps` change — but not on mount, so a
 * `?page=` deep link survives the initial render.
 */
export function useResetPageOnFilterChange(
  setPage: (page: number) => void,
  deps: React.DependencyList,
): void {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!mounted) {
      setMounted(true);
      return;
    }
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
