"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronsUpDownIcon, LoaderIcon, X } from "lucide-react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SmoothButton from "@/components/ui/smoothui/smooth-button";
import { apiGet } from "@/lib/api";
import type { Paged } from "@/lib/types";
import { cn } from "@/lib/utils";

type SelectRow = Record<string, string | number>;

export interface SearchSelectProps {
  /** List action supporting `?search=&ids=&per_page=` (e.g. list_songs). */
  action: string;
  /** Maps a raw row to the id + display label. */
  rowToOption: (row: SelectRow) => { id: number; label: string };
  /** Controlled value: "" | "12" | "12,45" (comma-separated when multiple). */
  value: string;
  onChange: (value: string) => void;
  /** Pick many ids (comma-separated output). */
  multiple?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  "aria-label"?: string;
}

function parseIds(value: string): string[] {
  return value
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
}

/**
 * Async, server-searched select that replaces manual ID entry.
 * Selected ids render as chips (multi) or as the trigger label (single);
 * labels are resolved through the same list endpoint via `?ids=`.
 */
export function SearchSelect({
  action,
  rowToOption,
  value,
  onChange,
  multiple = false,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No results found.",
  className,
  "aria-label": ariaLabel,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<{ id: number; label: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [labels, setLabels] = useState<Record<string, string>>({});

  // Parents pass inline lambdas — ref them so effects don't re-run each render.
  const rowToOptionRef = useRef(rowToOption);
  useEffect(() => {
    rowToOptionRef.current = rowToOption;
  }, [rowToOption]);

  const ids = parseIds(value);
  const unresolved = ids.filter((id) => !(id in labels));
  const unresolvedKey = unresolved.join(",");

  const fetchPage = useCallback(
    async (term: string) => {
      setLoading(true);
      try {
        const data = await apiGet<Paged<SelectRow>>(action, {
          search: term || undefined,
          per_page: 20,
        });
        const mapped = data.rows.map((row) => rowToOptionRef.current(row));
        setOptions(mapped);
        setTotal(data.total);
        setLabels((prev) => {
          const next = { ...prev };
          for (const option of mapped) next[String(option.id)] = option.label;
          return next;
        });
      } catch {
        setOptions([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    [action],
  );

  // Search (debounced) whenever the popover is open and the term changes.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => void fetchPage(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [open, query, fetchPage]);

  // Resolve labels for ids that were set before any search ran (edit forms).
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

  const commit = (nextIds: string[]) => {
    onChange(nextIds.join(","));
  };

  const toggle = (option: { id: number; label: string }) => {
    const key = String(option.id);
    setLabels((prev) => ({ ...prev, [key]: option.label }));
    const next = ids.includes(key)
      ? ids.filter((id) => id !== key)
      : multiple
        ? [...ids, key]
        : [key];
    commit(next);
    if (!multiple) setOpen(false);
  };

  const remove = (id: string) => commit(ids.filter((picked) => picked !== id));

  const selectedLabel = ids.length === 1 && !multiple ? labels[ids[0]] : undefined;
  const moreCount = Math.max(0, total - options.length);

  return (
    <div className={cn("space-y-1.5", className)}>
      {multiple && ids.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ids.map((id) => (
            <span
              key={id}
              className="inline-flex max-w-56 items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-xs"
            >
              <span className="truncate">{labels[id] ?? `#${id}`}</span>
              <button
                type="button"
                aria-label={`Remove ${labels[id] ?? id}`}
                className="text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => remove(id)}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <SmoothButton
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-label={ariaLabel}
              className={cn(
                "h-9 w-full justify-between px-3 text-left font-normal [&:hover_*]:text-black",
                !selectedLabel && ids.length === 0 && "text-muted-foreground",
              )}
              type="button"
              variant="outline"
            />
          }
        >
          <span className="truncate">
            {selectedLabel ??
              (multiple && ids.length > 0
                ? `${ids.length} selected`
                : placeholder)}
          </span>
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
              {!loading && <CommandEmpty>{emptyText}</CommandEmpty>}
              {!loading && options.length > 0 && (
                <CommandGroup>
                  {options.map((option) => (
                    <CommandItem
                      key={option.id}
                      value={String(option.id)}
                      keywords={[option.label]}
                      onSelect={() => toggle(option)}
                    >
                      <CheckIcon
                        className={cn(
                          "mr-2 size-4 shrink-0",
                          ids.includes(String(option.id)) ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="truncate">{option.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
          {moreCount > 0 && (
            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              Showing {options.length} of {total} — keep typing to narrow down
            </p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
