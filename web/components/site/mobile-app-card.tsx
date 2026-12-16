"use client";

/**
 * Home "mobile app" card. The Play Store link has a known listing fallback so
 * the download action remains available before app settings finish loading.
 */

import Image from "next/image";
import { ArrowUpRight, Smartphone } from "lucide-react";

import { withBrandRevision } from "@/components/brand-mark";
import { GOOGLE_PLAY_URL } from "@/lib/site/app-links";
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
  const playUrl = safeStoreUrl(data?.play_store_url) ?? GOOGLE_PLAY_URL;
  const appStoreUrl = safeStoreUrl(data?.app_store_url);

  const name = data?.app_name?.trim() || "Jambh Bhakti";
  const logo = data?.app_logo_url?.trim();
  const versionedLogo = logo ? withBrandRevision(logo) : null;

  return (
    <section
      aria-label={`${name} mobile app`}
      className="blur-panel relative overflow-hidden p-4"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-10 size-40 rounded-full bg-accent/15 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-20 left-1/3 size-36 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] text-white shadow-[0_10px_22px_-12px_rgba(255,107,0,0.65)]">
            {versionedLogo ? (
              <Image
                src={versionedLogo}
                alt=""
                fill
                sizes="56px"
                className="object-contain p-1.5"
              />
            ) : (
              <Smartphone className="size-6" aria-hidden />
            )}
          </span>

          <div className="min-w-0">
            <p className="text-[9px] font-bold tracking-[0.15em] text-accent uppercase">
              Listen on the go
            </p>
            <h2 className="mt-0.5 text-base font-black tracking-tight text-ink">
              {name} is in your pocket
            </h2>
            <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-ink3">
              Stream bhajans, keep your favourites and playlists synced, and
              find your recent tracks on your phone.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          {playUrl && (
            <a
              href={playUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-2 text-[11px] font-bold text-white transition hover:brightness-110"
            >
              Get it on Google Play
              <ArrowUpRight className="size-3" aria-hidden />
            </a>
          )}
          {appStoreUrl && (
            <a
              href={appStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-foreground/[0.03] px-3 py-2 text-[11px] font-bold text-ink transition hover:border-accent hover:text-accent"
            >
              Download on the App Store
              <ArrowUpRight className="size-3" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
