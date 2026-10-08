"use client";

/**
 * SearchBar — wide rounded field in the top bar. Submits to /search
 * (>= 2 chars, same rule as the old topbar input).
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

interface SearchBarProps {
  className?: string;
  /** Input placeholder (spec: "Search by artists, songs or albums"). */
  placeholder?: string;
}

export function SearchBar({
  className,
  placeholder = "Search by artists, songs or albums",
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2) return;
    router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <form
      role="search"
      onSubmit={submit}
      className={cn(
        "group relative w-full transition-colors duration-200 ease-house",
        className,
      )}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle transition-colors duration-200 group-focus-within:text-primary"
      />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label="Search songs, artists, albums"
        className="h-10 w-full rounded-full border border-hairline bg-elevated pr-4 pl-11 text-sm text-foreground placeholder:text-subtle transition-colors duration-200 ease-house hover:border-border focus:border-primary/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/25 [&::-webkit-search-cancel-button]:appearance-none"
      />
    </form>
  );
}
