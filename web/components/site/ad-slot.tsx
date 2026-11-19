"use client";

/**
 * AdSense slot.
 *
 * Replaces the old "Sponsored" mock card: this renders a real `<ins
 * class="adsbygoogle">` unit and pushes it once the Google loader is on the
 * page. Configuration is env-driven so no keys live in the repo:
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT   → data-ad-client (defaults to Google's
 *                                  public sample/test publisher id so a dev
 *                                  build shows test creatives, never a
 *                                  real paying campaign)
 *   NEXT_PUBLIC_ADSENSE_TEST     → "true" (default) marks the unit as test
 *                                  traffic via data-adtest
 *   NEXT_PUBLIC_ADSENSE_SLOT_*   → per-placement data-ad-slot
 *      (_SIDEBAR | _BANNER | _RAIL | _MOBILE)
 *
 * A slot with no configured id falls back to the sample unit while test mode
 * is on, and renders nothing once `NEXT_PUBLIC_ADSENSE_TEST=false` — a fake
 * placeholder is worse than no ad.
 *
 * `adsEnabled` (NEXT_PUBLIC_ADS_ENABLED, toggleable in the UI store) still
 * hides every slot instantly.
 */

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export type AdVariant = "sidebar" | "banner" | "rail" | "mobile";

interface AdSlotProps {
  variant: AdVariant;
  /** Headline shown in the placeholder (mock creative). */
  label?: string;
  /** Secondary mock copy. */
  hint?: string;
  className?: string;
}

/** Google's public sample publisher id — used for test traffic by default. */
const TEST_CLIENT = "ca-pub-3940256099942544";

/**
 * Google's AdSense sample slot. Only used while ADSENSE_TEST is on, so the
 * site shows a real (test) creative instead of nothing before the AdSense
 * account is approved and real slot ids exist. It is never charged.
 */
const TEST_SLOT = "1234567890";

const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT || TEST_CLIENT;

const ADSENSE_TEST = (process.env.NEXT_PUBLIC_ADSENSE_TEST ?? "true") !== "false";

const SLOT_BY_VARIANT: Record<AdVariant, string | undefined> = {
  sidebar: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
  banner: process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER,
  rail: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RAIL,
  mobile: process.env.NEXT_PUBLIC_ADSENSE_SLOT_MOBILE,
};

/** Slot heights per placement — keeps layout identical to the old card. */
const VARIANT_CLASSES: Record<AdVariant, string> = {
  sidebar: "flex-col items-start justify-center p-4",
  banner: "items-center justify-center px-5 py-4",
  rail: "items-start justify-center p-4",
  mobile: "items-center justify-center px-4 py-3",
};

const VARIANT_SIZE: Record<AdVariant, string> = {
  sidebar: "w-full min-h-36",
  banner: "w-full min-h-16",
  rail: "w-full min-h-24",
  mobile: "w-full min-h-16",
};

let loaderPromise: Promise<void> | null = null;

/** Inject the AdSense loader exactly once per page. */
function loadAdsense(client: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (loaderPromise) return loaderPromise;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) {
    loaderPromise = Promise.resolve();
    return loaderPromise;
  }
  loaderPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("AdSense loader failed"));
    document.head.appendChild(script);
  });
  return loaderPromise;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({ variant, label, hint, className }: AdSlotProps) {
  const adsEnabled = useSiteUi((s) => s.adsEnabled);
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const slot = SLOT_BY_VARIANT[variant] ?? (ADSENSE_TEST ? TEST_SLOT : undefined);

  const visible = adsEnabled && Boolean(slot);

  useEffect(() => {
    if (!visible || pushedRef.current || !insRef.current) return;
    pushedRef.current = true;

    loadAdsense(ADSENSE_CLIENT)
      .then(() => {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
          // Blocked by an extension or an unapproved domain — the slot just
          // stays empty; never surface an ad error to the listener.
          pushedRef.current = false;
        }
      })
      .catch(() => {
        pushedRef.current = false;
      });
  }, [visible]);

  if (!visible) return null;

  return (
    <aside
      data-slot="ad-slot"
      data-ad-variant={variant}
      aria-label="Advertisement"
      className={cn(
        "relative flex overflow-hidden rounded-xl border border-hairline bg-elevated transition-colors duration-200 ease-house",
        VARIANT_SIZE[variant],
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {/* Skeleton sits BEHIND the unit: <ins> is transparent until Google
          fills it, then the creative covers it. Never a fake ad. */}
      <span className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
        <span className="rounded-full border border-hairline px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-subtle uppercase">
          {label ?? "Sponsored"}
        </span>
        {hint && <span className="truncate text-xs text-subtle">{hint}</span>}
      </span>

      <ins
        ref={insRef}
        className="adsbygoogle relative z-10 block h-full w-full"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
        {...(ADSENSE_TEST ? { "data-adtest": "on" } : {})}
      />
    </aside>
  );
}
