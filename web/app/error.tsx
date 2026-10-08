"use client";

/**
 * Route error boundary — shown when a page throws during render or data
 * fetch. Styled with the site tokens; `reset()` re-runs the failed segment
 * without a full reload.
 */

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: (Error & { digest?: string }) | { message?: string; digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl border border-hairline bg-elevated text-destructive">
        <AlertTriangle className="size-7" />
      </span>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Something went wrong
        </h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          The page hit an unexpected error. Trying again usually fixes it — if
          not, head back home and pick another track.
        </p>
        {error?.digest && (
          <p className="text-xs text-muted-foreground/70">
            Reference: {error.digest}
          </p>
        )}
        {error?.message && (
          <p className="mx-auto max-w-md break-words font-mono text-xs text-muted-foreground/60">
            {error.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-[0_16px_36px_-16px_rgba(255,107,0,0.9)] transition-all duration-200 ease-house hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
        >
          <RotateCcw className="size-4" />
          Try again
        </button>

        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-elevated px-5 text-sm font-semibold text-muted-foreground transition-all duration-200 ease-house hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          <Home className="size-4" />
          Back to home
        </Link>
      </div>
    </div>
  );
}
