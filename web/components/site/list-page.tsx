"use client";

/**
 * Shared paginated list scaffolding — header, entity grid/rows, Load-more
 * footer. Every library/radio/search list renders through this so paging,
 * loading and empty states behave identically (brief: shared code logic).
 */

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/site/ab/states";

interface ListPageProps {
  title: string;
  subtitle?: string;
  total?: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  loading?: boolean;
  /** The page's query failed — show the shared retry panel instead of an empty list. */
  error?: boolean;
  onRetry?: () => void;
  errorTitle?: string;
  emptyTitle?: string;
  emptyHint?: string;
  /** AuraBeats hero tile — gradient square + icon (favourites parity). */
  hero?: { icon: React.ReactNode };
  /** Right-hand banner action (Play all, etc.). */
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function ListPage({
  title,
  subtitle,
  total,
  page,
  totalPages,
  onPageChange,
  loading = false,
  error = false,
  onRetry,
  errorTitle,
  emptyTitle = "Nothing here yet",
  emptyHint,
  hero,
  action,
  children,
}: ListPageProps) {
  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* AuraBeats banner — glass panel, optional gradient hero tile. */}
      <header className="blur-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex min-w-0 items-center gap-4">
          {hero && (
            <span
              className="flex aspect-square w-16 shrink-0 items-center justify-center rounded-2xl shadow-xl sm:w-20"
              style={{
                backgroundImage:
                  "linear-gradient(135deg, var(--c-accent), var(--c-accent2))",
              }}
            >
              {hero.icon}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl font-black tracking-tight text-ink">
              {title}
            </h1>
            {subtitle || total !== undefined ? (
              <p className="mt-1 text-xs text-ink3">
                {subtitle ??
                  (total !== undefined
                    ? `${total} item${total === 1 ? "" : "s"}`
                    : "")}
              </p>
            ) : null}
          </div>
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </header>

      {error ? (
        <ErrorState
          title={errorTitle ?? "This page didn't load"}
          message="Check your connection and try again."
          onRetry={onRetry}
        />
      ) : loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="aspect-square rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        children
      )}

      {!error && !loading && totalPages <= 1 && (
        <>{total === 0 && <EmptyState title={emptyTitle} hint={emptyHint} />}</>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-center gap-3 pt-2"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
            Prev
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}

/** Grid container for MediaCard children (used inside ListPage). */
export function CardGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 xl:grid-cols-6">
      {children}
    </div>
  );
}
