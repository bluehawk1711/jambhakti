"use client";

import { useState, useRef, useEffect, useId, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Utilities ────────────────────────────────────────────────────────────────

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// ── Animation variants ───────────────────────────────────────────────────────

const buttonMotionVariants = {
  step1: { x: 0, width: 100 },
  step2: { x: 0, width: 240 },
};

const iconMotionVariants = {
  hidden: { x: -50, opacity: 0 },
  visible: { x: 16, opacity: 1 },
};

// ── Icons ────────────────────────────────────────────────────────────────────

function SearchSvgIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M10 6.5C10 8.433 8.433 10 6.5 10C4.567 10 3 8.433 3 6.5C3 4.567 4.567 3 6.5 3C8.433 3 10 4.567 10 6.5ZM9.30884 10.0159C8.53901 10.6318 7.56251 11 6.5 11C4.01472 11 2 8.98528 2 6.5C2 4.01472 4.01472 2 6.5 2C8.98528 2 11 4.01472 11 6.5C11 7.56251 10.6318 8.53901 10.0159 9.30884L12.8536 12.1464C13.0488 12.3417 13.0488 12.6583 12.8536 12.8536C12.6583 13.0488 12.3417 13.0488 12.1464 12.8536L9.30884 10.0159Z"
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
      />
    </svg>
  );
}

function LoadingSvgIcon() {
  const lines: [number, number, number, number][] = [
    [128, 32, 128, 64],
    [195.88, 60.12, 173.25, 82.75],
    [224, 128, 192, 128],
    [195.88, 195.88, 173.25, 173.25],
    [128, 224, 128, 192],
    [60.12, 195.88, 82.75, 173.25],
    [32, 128, 64, 128],
    [60.12, 60.12, 82.75, 82.75],
  ];
  return (
    <svg
      className="gooey-search-loading"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      aria-label="Loading"
      role="status"
      style={{ width: 20, height: 20 }}
    >
      <rect width="256" height="256" fill="none" />
      {lines.map(([x1, y1, x2, y2], i) => (
        <line
          key={i}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={16}
        />
      ))}
    </svg>
  );
}

function InfoSvgIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 15 15"
      fill="none"
      aria-hidden="true"
      style={{ width: 16, height: 16, flexShrink: 0, opacity: 0.7 }}
    >
      <path
        d="M7.49991 0.876892C3.84222 0.876892 0.877075 3.84204 0.877075 7.49972C0.877075 11.1574 3.84222 14.1226 7.49991 14.1226C11.1576 14.1226 14.1227 11.1574 14.1227 7.49972C14.1227 3.84204 11.1576 0.876892 7.49991 0.876892ZM1.82707 7.49972C1.82707 4.36671 4.36689 1.82689 7.49991 1.82689C10.6329 1.82689 13.1727 4.36671 13.1727 7.49972C13.1727 10.6327 10.6329 13.1726 7.49991 13.1726C4.36689 13.1726 1.82707 10.6327 1.82707 7.49972ZM8.24992 4.49999C8.24992 4.91413 7.91413 5.24999 7.49992 5.24999C7.08571 5.24999 6.74992 4.91413 6.74992 4.49999C6.74992 4.08577 7.08571 3.74999 7.49992 3.74999C7.91413 3.74999 8.24992 4.08577 8.24992 4.49999ZM6.00003 5.99999H6.50003H7.50003C7.77618 5.99999 8.00003 6.22384 8.00003 6.49999V9.99999H8.50003H9.00003V11H8.50003H7.50003H6.50003H6.00003V9.99999H6.50003H7.00003V6.99999H6.50003H6.00003V5.99999Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

// ── Public types ─────────────────────────────────────────────────────────────

export interface GooeySearchProps {
  /** Strings to search locally. Ignored when `onSearch` is provided. */
  items?: string[];
  /** Async/sync custom search function for external data sources. */
  onSearch?: (query: string) => Promise<string[]> | string[];
  /** Input placeholder text. */
  placeholder?: string;
  /** Label shown on the collapsed button. */
  buttonLabel?: string;
  /** Called when the user clicks a result item. */
  onSelect?: (item: string) => void;
  /** Extra class names for the outermost wrapper. */
  className?: string;
  /** Input debounce delay in ms. Defaults to 500. */
  debounceMs?: number;
  /** Maximum number of results to render. Defaults to 5. */
  maxResults?: number;
}

// ── Component ────────────────────────────────────────────────────────────────

/**
 * Stable default: `items = []` as a parameter default would allocate a fresh
 * array on EVERY render, changing the search effect's dependency list each
 * time and looping its setState forever ("Maximum update depth exceeded").
 */
const EMPTY_ITEMS: string[] = [];

export function GooeySearch({
  items = EMPTY_ITEMS,
  onSearch,
  placeholder = "Type to search...",
  buttonLabel = "Search",
  onSelect,
  className,
  debounceMs = 500,
  maxResults = 5,
}: GooeySearchProps) {
  const uid = useId().replace(/:/g, "_");

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const debouncedQuery = useDebounce(searchText, debounceMs);
  const query = searchText.trim();

  // Consumers routinely pass an inline `onSearch` arrow — reading it through a
  // ref keeps parent re-renders from re-running (and re-fetching) the effect.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  const close = useCallback(() => {
    setStep(1);
    setSearchText("");
    setResults([]);
    setIsLoading(false);
  }, []);

  // Step only ever advances 1 -> 2, so the effect's sole job is to focus the
  // freshly-mounted input.
  useEffect(() => {
    if (step === 2) inputRef.current?.focus();
  }, [step]);

  // Dismiss: Escape or a click outside the wrapper collapses back to the pill.
  useEffect(() => {
    if (step !== 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && wrapperRef.current && !wrapperRef.current.contains(target)) close();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [step, close]);

  useEffect(() => {
    let cancelled = false;

    // All state writes live inside the async closure so none run synchronously
    // in the effect body (keeps React from cascading renders).
    const run = async () => {
      if (!debouncedQuery) {
        // Bail out via updater: re-setting [] to [] must not re-render.
        setResults((prev) => (prev.length === 0 ? prev : []));
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        let data: string[];
        if (onSearchRef.current) {
          data = await onSearchRef.current(debouncedQuery);
        } else {
          await new Promise<void>((r) => setTimeout(r, 300));
          data = items.filter((item) =>
            item.toLowerCase().includes(debouncedQuery.trim().toLowerCase())
          );
        }
        if (!cancelled) setResults(data.slice(0, maxResults));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    run();
    return () => { cancelled = true; };
  }, [debouncedQuery, items, maxResults]);

  const handleSelect = (item: string) => {
    close();
    onSelect?.(item);
  };

  const showPopover = step === 2 && (isLoading || query !== "");

  return (
    <div
      ref={wrapperRef}
      className={cn("relative z-0 inline-flex items-center justify-center", className)}
    >
      {/* Keyframe injection for loading spinner */}
      <style>{`
        .gooey-search-loading {
          animation: gooeySearchSpin 0.5s linear infinite;
          transform-origin: center center;
        }
        @keyframes gooeySearchSpin { to { transform: rotate(180deg); } }
        .gooey-search-input::placeholder { color: var(--background); opacity: 0.55; }
      `}</style>

      {/* Morphing search pill */}
      <motion.div
        variants={buttonMotionVariants}
        initial="step1"
        animate={step === 1 ? "step1" : "step2"}
        transition={{ duration: 0.75, type: "spring", bounce: 0.15 }}
        onClick={() => step === 1 && setStep(2)}
        whileHover={{ scale: step === 2 ? 1 : 1.05 }}
        whileTap={{ scale: 0.95 }}
        role={step === 1 ? "button" : undefined}
        aria-label={step === 1 ? "Open search" : undefined}
        className="relative flex items-center"
        style={{
          backgroundColor: "var(--foreground)",
          color: "var(--background)",
          cursor: "pointer",
          letterSpacing: -0.5,
          outline: "none",
          border: "none",
          borderRadius: 9999,
          padding: "10px 20px",
        }}
      >
        {step === 1 ? (
          <span
            style={{
              pointerEvents: "none",
              textAlign: "center",
              color: "var(--background)",
              opacity: 0.72,
              fontSize: 14,
              display: "block",
            }}
          >
            {buttonLabel}
          </span>
        ) : (
          <>
            <input
              ref={inputRef}
              type="text"
              className="gooey-search-input min-w-0 flex-1"
              placeholder={placeholder}
              aria-label="Search input"
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") close();
                if (e.key === "Enter" && results.length > 0) handleSelect(results[0]);
              }}
              style={{
                width: "100%",
                backgroundColor: "transparent",
                outline: "none",
                border: "none",
                color: "var(--background)",
                fontSize: 14,
              }}
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={(e) => {
                e.stopPropagation();
                close();
              }}
              className="ml-1 inline-flex shrink-0 items-center justify-center rounded-full p-1 opacity-70 transition-opacity hover:opacity-100"
              style={{ color: "var(--background)" }}
            >
              <X className="size-3.5" />
            </button>
          </>
        )}
      </motion.div>

      {/* Floating icon bubble */}
      <AnimatePresence mode="wait">
        {step === 2 && (
          <motion.div
            key="icon-bubble"
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={iconMotionVariants}
            transition={{ delay: 0.1, duration: 0.85, type: "spring", bounce: 0.15 }}
            style={{
              position: "absolute",
              backgroundColor: "var(--foreground)",
              width: 46,
              height: 46,
              right: -5,
              top: -1,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              borderRadius: 9999,
              color: "var(--background)",
            }}
          >
            {isLoading ? <LoadingSvgIcon /> : <SearchSvgIcon />}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results — clean popover under the pill (no gooey filter overlap) */}
      <AnimatePresence>
        {showPopover && (
          <motion.div
            key={`results-${uid}`}
            role="listbox"
            aria-label="Search results"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="absolute left-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl"
          >
            {isLoading ? (
              <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
                <LoadingSvgIcon />
                Searching…
              </div>
            ) : results.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted-foreground">No matches found.</p>
            ) : (
              results.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={false}
                  tabIndex={0}
                  onClick={() => handleSelect(item)}
                  onKeyDown={(e) => e.key === "Enter" && handleSelect(item)}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors hover:bg-accent/15 focus:bg-accent/15 focus:outline-none"
                >
                  <InfoSvgIcon />
                  <span className="truncate">{item}</span>
                </button>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default GooeySearch;
