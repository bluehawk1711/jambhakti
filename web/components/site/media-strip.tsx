"use client";

/**
 * Horizontal card strip — the RN-app-style carousel used by home sections
 * and library rows. One scroll container, identical snap behaviour
 * everywhere (brief: shared UI + mobile layout parity).
 */

import { Skeleton } from "@/components/ui/skeleton";

interface MediaStripProps {
  children: React.ReactNode;
  /** Skeleton tiles while the query loads. */
  loading?: boolean;
  skeletonCount?: number;
  /** Accessible label for the region. */
  label?: string;
}

export function MediaStrip({
  children,
  loading = false,
  skeletonCount = 6,
  label,
}: MediaStripProps) {
  if (loading) {
    return (
      <div
        className="flex gap-4 overflow-hidden"
        aria-busy
        aria-label={label ?? "Loading"}
      >
        {Array.from({ length: skeletonCount }, (_, index) => (
          <div key={index} className="w-36 shrink-0 space-y-2 sm:w-44">
            <Skeleton className="aspect-square rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      role="list"
      aria-label={label}
      className="flex snap-x gap-4 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </div>
  );
}

// EmptyState lives with ErrorState so both share one panel; re-exported here
// because most sections import it alongside MediaStrip.
export { EmptyState } from "@/components/site/ab/states";
