"use client";

/**
 * Home "mobile app" card. Rendered only when at least one public store URL is
 * configured in tbl_settings (migration 009), so an app-less deployment never
 * advertises a dead download.
 */

import Image from "next/image";
import { ArrowUpRight, Smartphone } from "lucide-react";

import { withBrandRevision } from "@/components/brand-mark";
import { useAppDetails } from "@/lib/site/queries";

function safeStoreUrl(value: string | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function MobileAppCard() {
  const { data } = useAppDetails();
  const playUrl = safeStoreUrl(data?.play_store_url);
  const appStoreUrl = safeStoreUrl(data?.app_store_url);

  if (!playUrl && !appStoreUrl) return null;

  const name = data?.app_name?.trim() || "Jambh Bhakti";
  const logo = data?.app_logo_url?.trim();
  const versionedLogo = logo ? withBrandRevision(logo) : null;

  return (
    <section
      aria-label={`${name} mobile app`}
      className="blur-panel relative overflow-hidden p-5 sm:p-6"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-accent/15 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-28 left-1/3 size-56 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] text-white shadow-[0_14px_30px_-12px_rgba(255,107,0,0.65)]">
            {versionedLogo ? (
              <Image
                src={versionedLogo}
                alt=""
                fill
                sizes="64px"
                className="object-contain p-2"
              />
            ) : (
              <Smartphone className="size-7" aria-hidden />
            )}
          </span>

          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.18em] text-accent uppercase">
              Listen on the go
            </p>
            <h2 className="mt-1 text-lg font-black tracking-tight text-ink">
              {name} is in your pocket
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-ink3">
              Stream the same bhajans, keep your favourites and playlists, and
              pick up recently played tracks on your phone.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          {playUrl && (
            <a
              href={playUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
            >
              Get it on Google Play
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          )}
          {appStoreUrl && (
            <a
              href={appStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.03] px-4 py-2.5 text-xs font-bold text-ink transition hover:border-accent hover:text-accent"
            >
              Download on the App Store
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
