"use client";

/**
 * Horizontal card strip — the RN-app-style carousel used by home sections
 * and library rows. One scroll container, identical snap behaviour
 * everywhere (brief: shared UI + mobile layout parity).
 */

import { Sparkles } from "lucide-react";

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

/** Centered empty state shared by every list section. */
export function EmptyState({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  // AuraBeats EmptyState — glass panel + sparkle badge instead of the old
  // dashed-border box.
  return (
    <div className="blur-panel flex flex-col items-center gap-3 p-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
        <Sparkles className="size-6" />
      </span>
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        {hint && (
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink3">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
