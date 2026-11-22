"use client";

/**
 * Shared legal scaffolding for Terms & Privacy — rendered WITHOUT the app
 * chrome (the shell drops the sidebar/header for /terms and /privacy).
 *
 * Standalone treatment per the brief: back button, big heading, then the
 * document body. Copy stays a literal mirror of mobile/lib/i18n/en.ts
 * `legal.*` keys so both platforms read identically.
 */

import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Lock, type LucideIcon } from "lucide-react";

export interface LegalSection {
  heading: string;
  body: string;
}

interface LegalPageProps {
  title: string;
  icon: LucideIcon;
  intro: string;
  sections: LegalSection[];
  updated?: string;
}

export function LegalPage({
  title,
  icon: Icon,
  intro,
  sections,
  updated = "2026-01-01",
}: LegalPageProps) {
  const router = useRouter();

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <article className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      {/* Back button — the only navigation on this page. */}
      <button
        type="button"
        onClick={goBack}
        className="group mb-8 inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-elevated pr-4 pl-3 text-sm font-semibold text-muted-foreground transition-all duration-200 ease-house hover:border-primary/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4 transition-transform duration-200 ease-house group-hover:-translate-x-0.5" />
        Back
      </button>

      <header className="space-y-5">
        <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-subtle uppercase">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
            <Icon className="size-4" />
          </span>
          Jambh Bhakti · Last updated {updated}
        </p>

        <h1 className="text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
          {title}
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          {intro}
        </p>
      </header>

      {/* Sections */}
      <ol className="mt-10 space-y-0">
        {sections.map((section, index) => (
          <li
            key={section.heading}
            className="border-t border-hairline py-7 first:border-t-0 first:pt-0"
          >
            <div className="flex gap-4">
              <span className="w-7 shrink-0 pt-0.5 text-sm font-bold tabular-nums text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 space-y-2">
                <h2 className="text-lg font-semibold tracking-tight">
                  {section.heading}
                </h2>
                <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                  {section.body}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <footer className="mt-10 border-t border-hairline pt-6">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-all duration-200 ease-house hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" />
          Back to Jambh Bhakti
        </button>
      </footer>
    </article>
  );
}

/** Icon swap helper — privacy uses the lock, terms the document. */
export const TERMS_ICON = FileText;
export const PRIVACY_ICON = Lock;
