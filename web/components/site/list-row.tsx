"use client";

/**
 * ListRow — the shared 40px-row primitive behind PlaylistRow, TrackRow and
 * every right-rail list.
 *
 * Structure: [artwork] title / subtitle ........ meta · play · kebab
 * The artwork plays (when the row can queue), the title opens the detail
 * page — nested-interactive rules stay valid (no <a> inside <a>).
 */

import Link from "next/link";
import { MoreVertical, Pause, Play } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface KebabAction {
  label: string;
  onSelect: () => void;
}

/** Three-dot menu shared by playlist / track / rail rows. */
export function RowKebab({
  label,
  actions,
  className,
}: {
  label: string;
  actions: KebabAction[];
  className?: string;
}) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`More options for ${label}`}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
              className,
            )}
          />
        }
      >
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {actions.map((action) => (
          // Base UI menu items take onClick — onSelect is a Radix API and is
          // silently ignored here (that made row menus do nothing).
          <DropdownMenuItem key={action.label} onClick={action.onSelect}>
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Round play/pause control used at the end of every playable row. */
export function RowPlayButton({
  playing,
  label,
  onClick,
}: {
  playing: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? `Pause ${label}` : `Play ${label}`}
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full border border-hairline text-muted-foreground transition-all duration-200 ease-house",
        "hover:border-primary/60 hover:bg-primary hover:text-primary-foreground hover:scale-105 active:scale-95",
        "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
        playing && "border-primary/60 text-primary",
      )}
    >
      {playing ? (
        <Pause className="size-3.5 fill-current" />
      ) : (
        <Play className="size-3.5 fill-current" />
      )}
    </button>
  );
}

interface ListRowProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Right-aligned secondary text (e.g. "12 tracks · 48m"). */
  meta?: React.ReactNode;
  image?: string;
  /** Detail route — wraps title + artwork. */
  href?: string;
  /** When present, the artwork becomes a play control. */
  onPlay?: () => void;
  playing?: boolean;
  isCurrent?: boolean;
  right?: React.ReactNode;
  className?: string;
}

export function ListRow({
  title,
  subtitle,
  meta,
  image,
  href,
  onPlay,
  playing = false,
  isCurrent = false,
  right,
  className,
}: ListRowProps) {
  const artwork = (
    <span
      className={cn(
        "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-elevated text-muted-foreground ring-1 ring-hairline transition-transform duration-200 ease-house",
        (onPlay || href) && "group-hover:ring-primary/40",
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-base">♪</span>
      )}
      {onPlay && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          {playing ? (
            <Pause className="size-4 fill-current" />
          ) : (
            <Play className="size-4 fill-current" />
          )}
        </span>
      )}
    </span>
  );

  const body = (
    <>
      {onPlay ? (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`${playing ? "Pause" : "Play"} ${title}`}
          className="shrink-0 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          {artwork}
        </button>
      ) : href ? (
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className="shrink-0 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          {artwork}
        </Link>
      ) : (
        artwork
      )}

      <span className="min-w-0 flex-1">
        {href ? (
          <Link
            href={href}
            className={cn(
              "block truncate text-sm font-semibold transition-colors duration-200 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
              isCurrent && "text-primary",
            )}
          >
            {title}
          </Link>
        ) : (
          <span
            className={cn(
              "block truncate text-sm font-semibold",
              isCurrent && "text-primary",
            )}
          >
            {title}
          </span>
        )}
        {subtitle && (
          <span className="block truncate text-xs text-subtle">{subtitle}</span>
        )}
      </span>

      {meta && (
        <span className="hidden shrink-0 text-xs tabular-nums text-subtle sm:block">
          {meta}
        </span>
      )}
    </>
  );

  return (
    <div
      className={cn(
        "group flex h-14 items-center gap-3 rounded-xl border border-transparent px-2 transition-colors duration-200 ease-house",
        "bg-elevated/40 hover:border-hairline hover:bg-elevated focus-within:bg-elevated",
        isCurrent && "border-hairline bg-elevated",
        className,
      )}
    >
      {body}
      {right}
    </div>
  );
}
