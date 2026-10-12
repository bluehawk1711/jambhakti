"use client";

/**
 * AdvanceSelect — the shared admin entity picker (artist / category / album …).
 *
 * Replaces raw text fields and unsearchable `<select>`s that showed raw ids.
 * One component, three jobs:
 *  - server-side search (debounced, `?search=` on any `list_*` action),
 *  - pagination ("Load more" over the `Paged` envelope — page/per_page/total),
 *  - label resolution for pre-filled ids (`?ids=`) so edit forms show names.
 *
 * valueMode:
 *  - "id"    → value is "12,45" (row ids) — cat_id, album_id.
 *  - "label" → value IS the display text ("Shyam Bishnoi, Various") — for
 *    fields like mp3_artist that persist names, not ids.
 *
 * SearchSelect (search-select.tsx) re-exports this component so existing
 * callers inherit pagination for free.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronsUpDownIcon, LoaderIcon, X } from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SmoothButton from "@/components/ui/smoothui/smooth-button";
import { apiGet } from "@/lib/api";
import type { Paged } from "@/lib/types";
import { cn } from "@/lib/utils";

type SelectRow = Record<string, string | number>;

export interface AdvanceOption {
  id: number;
  label: string;
}

export interface AdvanceSelectProps {
  /** List action supporting `?search=&page=&per_page=&ids=` (e.g. list_artists). */
  action: string;
  /** Maps a raw row to the id + display label. */
  rowToOption: (row: SelectRow) => AdvanceOption;
  /** Controlled value: "" | "12" | "12,45" — or labels when valueMode="label". */
  value: string;
  onChange: (value: string) => void;
  /** Pick many (comma-separated output). */
  multiple?: boolean;
  /** "id" → tokens are ids; "label" → tokens are the display labels. */
  valueMode?: "id" | "label";
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Rows per page (backend clamps 1–100, default 20). */
  pageSize?: number;
  /** Show the Clear action in the popover footer. */
  clearable?: boolean;
  className?: string;
  "aria-label"?: string;
}

/** Split a controlled value into tokens (ids or labels). */
function parseTokens(value: string): string[] {
  return value
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token !== "");
}

export function AdvanceSelect({
  action,
  rowToOption,
  value,
  onChange,
  multiple = false,
  valueMode = "id",
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No results found.",
  pageSize = 20,
  clearable = true,
  className,
  "aria-label": ariaLabel,
}: AdvanceSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<AdvanceOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [labels, setLabels] = useState<Record<string, string>>({});

  // Parents pass inline lambdas — ref them so effects don't re-run each render.
  const rowToOptionRef = useRef(rowToOption);
  useEffect(() => {
    rowToOptionRef.current = rowToOption;
  }, [rowToOption]);

  const tokens = parseTokens(value);
  const isIdMode = valueMode === "id";
  const unresolved = isIdMode ? tokens.filter((t) => !(t in labels)) : [];
  const unresolvedKey = unresolved.join(",");

  const fetchPage = useCallback(
    async (term: string, pageNo: number, replace: boolean) => {
      if (replace) setLoading(true);
      else setLoadingMore(true);
      try {
        const data = await apiGet<Paged<SelectRow>>(action, {
          search: term || undefined,
          page: pageNo,
          per_page: pageSize,
        });
        const mapped = data.rows.map((row) => rowToOptionRef.current(row));
        setOptions((prev) => (replace ? mapped : [...prev, ...mapped]));
        setTotal(data.total);
        setPage(data.page || pageNo);
        setTotalPages(data.total_pages || 1);
        setLabels((prev) => {
          const next = { ...prev };
          for (const option of mapped) next[String(option.id)] = option.label;
          return next;
        });
      } catch {
        if (replace) {
          setOptions([]);
          setTotal(0);
          setPage(1);
          setTotalPages(1);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [action, pageSize],
  );

  // Search (debounced) whenever the popover is open — always restarts at page 1.
  useEffect(() => {
    if (!open) return;
    // Empty query (first open) fetches immediately; typing debounces 250ms.
    const delay = query.trim() === "" ? 0 : 250;
    const timer = setTimeout(() => void fetchPage(query.trim(), 1, true), delay);
    return () => clearTimeout(timer);
  }, [open, query, fetchPage]);

  // Resolve labels for ids set before any search ran (edit forms).
  useEffect(() => {
    if (unresolvedKey === "") return;
    let cancelled = false;
    apiGet<Paged<SelectRow>>(action, { ids: unresolvedKey, per_page: 100 })
      .then((data) => {
        if (cancelled) return;
        const resolved: Record<string, string> = {};
        for (const row of data.rows) {
          const option = rowToOptionRef.current(row);
          resolved[String(option.id)] = option.label;
        }
        setLabels((prev) => ({ ...prev, ...resolved }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [action, unresolvedKey]);

  const commit = (nextTokens: string[]) => onChange(nextTokens.join(","));

  const toggle = (option: AdvanceOption) => {
    const key = isIdMode ? String(option.id) : option.label;
    if (isIdMode) {
      setLabels((prev) => ({ ...prev, [String(option.id)]: option.label }));
    }
    const next = tokens.includes(key)
      ? tokens.filter((token) => token !== key)
      : multiple
        ? [...tokens, key]
        : [key];
    commit(next);
    if (!multiple) setOpen(false);
  };

  const hasMore = page < totalPages;
  const loadMore = () => {
    if (loadingMore || !hasMore) return;
    void fetchPage(query.trim(), page + 1, false);
  };

  const selectedLabel =
    tokens.length === 1 && !multiple && isIdMode ? labels[tokens[0]] : undefined;
  const triggerText = multiple
    ? tokens.length > 0
      ? `${tokens.length} selected`
      : placeholder
    : (selectedLabel ??
      (tokens.length > 0 && !isIdMode ? tokens[0] : placeholder));

  return (
    <div className={cn("space-y-1.5", className)}>
      {multiple && tokens.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tokens.map((token) => (
            <span
              key={token}
              className="inline-flex max-w-56 items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-xs"
            >
              <span className="truncate">{isIdMode ? (labels[token] ?? `#${token}`) : token}</span>
              <button
                type="button"
                aria-label={`Remove ${isIdMode ? (labels[token] ?? token) : token}`}
                className="text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => commit(tokens.filter((picked) => picked !== token))}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          // Instant feedback on open — never flash "No results" before fetch.
          if (next) setLoading(true);
          else setQuery("");
        }}
      >
        <PopoverTrigger
          render={
            <SmoothButton
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-label={ariaLabel}
              className={cn(
                "h-9 w-full justify-between px-3 text-left font-normal",
                tokens.length === 0 && "text-muted-foreground",
              )}
              type="button"
              variant="outline"
            />
          }
        >
          <span className="truncate">{triggerText}</span>
          <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="w-[var(--anchor-width)] min-w-64 p-0"
        >
          <Command shouldFilter={false}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={searchPlaceholder}
            />
            <CommandList>
              {loading && (
                <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                  <LoaderIcon className="mr-2 size-4 animate-spin" /> Loading…
                </div>
              )}
              {!loading && options.length === 0 && (
                <CommandEmpty>{emptyText}</CommandEmpty>
              )}
              {!loading && options.length > 0 && (
                <CommandGroup>
                  {options.map((option) => {
                    const key = isIdMode ? String(option.id) : option.label;
                    return (
                      <CommandItem
                        key={option.id}
                        value={String(option.id)}
                        keywords={[option.label]}
                        onSelect={() => toggle(option)}
                      >
                        <CheckIcon
                          className={cn(
                            "mr-2 size-4 shrink-0",
                            tokens.includes(key) ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span className="truncate">{option.label}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>
          </Command>

          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
            <span>
              {total > 0 ? `Showing ${options.length} of ${total}` : ""}
            </span>
            <div className="flex items-center gap-3">
              {clearable && tokens.length > 0 && (
                <button
                  type="button"
                  className="font-medium transition-colors hover:text-foreground"
                  onClick={() => commit([])}
                >
                  Clear
                </button>
              )}
              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  className="font-medium text-primary transition-colors hover:underline disabled:opacity-50"
                  onClick={loadMore}
                >
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
