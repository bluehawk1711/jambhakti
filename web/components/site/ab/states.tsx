"use client";

/**
 * Shared empty/error panels for the listener site.
 *
 * Every empty state and every failed query on the public site renders through
 * these two components, so they all match the home page: one centred card on
 * `bg-elevated`, an icon badge, a short friendly title, one line of guidance
 * and an optional action. Copy here is written for listeners — no developer
 * instructions (ports, "start the backend") and no admin-panel references.
 */

import type { ReactNode } from "react";
import { CloudOff, RefreshCw, Sparkles } from "lucide-react";

const PANEL =
  "mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-hairline bg-elevated p-8 text-center";

const RETRY =
  "inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none active:scale-[0.97]";

/** Nothing to show — not a failure. */
export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  /** Optional CTA (e.g. "Create playlist"). */
  action?: ReactNode;
  /** Override the sparkle glyph. */
  icon?: ReactNode;
}) {
  return (
    <div className={PANEL}>
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
        {icon ?? <Sparkles className="size-6" />}
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        {hint && (
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-subtle">
            {hint}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

/** A query failed — offer a retry instead of an empty-looking page. */
export function ErrorState({
  title = "Something didn't load",
  message,
  onRetry,
  retryLabel = "Try again",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className={PANEL} role="alert">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
        <CloudOff className="size-6" />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-subtle">
          {message}
        </p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className={RETRY}>
          <RefreshCw className="size-4" /> {retryLabel}
        </button>
      )}
    </div>
  );
}
