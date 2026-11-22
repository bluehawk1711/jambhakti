"use client";

/**
 * AdSense slot.
 *
 * Renders a real `<ins class="adsbygoogle">` unit and pushes it once Google's
 * loader has defined `window.adsbygoogle`. The loader itself is rendered by
 * app/(site)/layout.tsx so it is present in the initial HTML (site
 * verification + Auto Ads); this component only waits for it.
 *
 * Configuration lives in lib/site/ads.ts:
 *   NEXT_PUBLIC_ADSENSE_CLIENT / _PUBLISHER_ID → publisher
 *   NEXT_PUBLIC_ADSENSE_TEST                  → test creatives (dev default)
 *   NEXT_PUBLIC_ADSENSE_SLOT_*                → per-placement unit ids
 *
 * A placement renders only when ads are active AND that placement has a unit
 * id (adSlotReady): a box with nothing configured can never be filled by
 * Google, so it is simply not rendered — an empty white rectangle is worse
 * than no ad. `adsEnabled` (NEXT_PUBLIC_ADS_ENABLED, toggleable in the UI
 * store) still hides every slot instantly.
 */

import { useEffect, useRef } from "react";

import {
  ADSENSE_CLIENT,
  ADSENSE_SLOT_IDS,
  ADSENSE_TEST,
  adSlotReady,
  type AdVariant,
} from "@/lib/site/ads";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { cn } from "@/lib/utils";

export type { AdVariant };

interface AdSlotProps {
  variant: AdVariant;
  /** Headline shown in the placeholder (mock creative). */
  label?: string;
  /** Secondary mock copy. */
  hint?: string;
  className?: string;
}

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

/**
 * Resolve once the AdSense loader has defined `window.adsbygoogle`.
 *
 * The normal path is the server-rendered script from the site layout, which
 * may still be downloading when the first slot mounts — resolving on the
 * script tag alone used to push too early and leave the unit blank. If the
 * tag is somehow absent, inject it once as a fallback.
 */
function waitForAdsense(client: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.adsbygoogle) return Promise.resolve();
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise<void>((resolve, reject) => {
    let timer = 0;
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="adsbygoogle.js"]',
    );

    if (!existing) {
      const script = document.createElement("script");
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      script.onerror = () => {
        window.clearInterval(timer);
        loaderPromise = null;
        reject(new Error("AdSense loader failed"));
      };
      document.head.appendChild(script);
    }

    let attempts = 0;
    timer = window.setInterval(() => {
      if (window.adsbygoogle) {
        window.clearInterval(timer);
        resolve();
      } else if (++attempts >= 100) {
        window.clearInterval(timer);
        loaderPromise = null;
        reject(new Error("AdSense loader timed out"));
      }
    }, 100);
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
  const inFlightRef = useRef(false);

  const slot = ADSENSE_SLOT_IDS[variant]?.trim() || undefined;

  // adSlotReady: no AdSense env, or no unit id for this placement → no box.
  const visible = adsEnabled && adSlotReady(variant);

  useEffect(() => {
    if (!visible) {
      // Toggling ads off then on remounts the <ins>; it needs a fresh push.
      pushedRef.current = false;
      return;
    }
    if (pushedRef.current || inFlightRef.current || !insRef.current) return;

    inFlightRef.current = true;
    let cancelled = false;

    waitForAdsense(ADSENSE_CLIENT)
      .then(() => {
        inFlightRef.current = false;
        if (cancelled || !insRef.current) return;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          pushedRef.current = true;
        } catch {
          // Blocked by an extension or an unapproved domain — the slot just
          // stays empty; never surface an ad error to the listener.
          pushedRef.current = false;
        }
      })
      .catch(() => {
        inFlightRef.current = false;
      });

    return () => {
      cancelled = true;
      inFlightRef.current = false;
    };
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
