"use client";

/**
 * 404 — styled with the site tokens (theme-aware), big outlined numeral,
 * plain copy and two ways out. Serves both the site and the admin group.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home, SearchX } from "lucide-react";

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <div className="relative">
        <span
          aria-hidden
          className="block text-[7rem] leading-none font-black tracking-tight text-transparent select-none sm:text-[9rem] [-webkit-text-stroke:2px_var(--border)]"
        >
          404
        </span>
        <span className="absolute inset-0 flex items-center justify-center">
          <SearchX className="size-10 text-primary" />
        </span>
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          This page skipped a beat
        </h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          The link may be broken, or the page moved while the catalogue was
          being reorganised.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push("/");
          }}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-elevated px-5 text-sm font-semibold text-muted-foreground transition-all duration-200 ease-house hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" />
          Go back
        </button>

        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-[0_16px_36px_-16px_rgba(255,107,0,0.9)] transition-all duration-200 ease-house hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
        >
          <Home className="size-4" />
          Back to home
        </Link>
      </div>
    </div>
  );
}
