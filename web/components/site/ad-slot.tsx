"use client";

/**
 * Ad placeholder (brief: "keep UI placeholder for ads … boolean toggle to
 * quickly hide the ads").
 *
 * Restyled for the dark dashboard: a small, clearly-labelled "Sponsored"
 * card that matches every other card — never a full-bleed image. Returns
 * null the instant `adsEnabled` flips off (env default
 * NEXT_PUBLIC_ADS_ENABLED). Real ad-network tags slot in here later.
 */

import { toast } from "sonner";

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

/** Slot heights per placement — keeps layout identical to a future real ad. */
const VARIANT_CLASSES: Record<AdVariant, string> = {
  sidebar: "flex-col items-start justify-center gap-2 p-4",
  banner: "items-center gap-3 px-5 py-4",
  rail: "items-start gap-2 p-4",
  mobile: "items-center gap-2 px-4 py-3",
};

const VARIANT_SIZE: Record<AdVariant, string> = {
  sidebar: "w-full min-h-36",
  banner: "w-full min-h-16",
  rail: "w-full min-h-24",
  mobile: "w-full min-h-16",
};

export function AdSlot({ variant, label, hint, className }: AdSlotProps) {
  const adsEnabled = useSiteUi((s) => s.adsEnabled);
  if (!adsEnabled) return null;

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
      <span className="shrink-0 rounded-full border border-hairline px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-subtle uppercase">
        Sponsored
      </span>

      <span className="min-w-0 flex-1">
        {label && (
          <span className="block truncate text-sm font-semibold">{label}</span>
        )}
        {hint && (
          <span className="block truncate text-xs text-subtle">{hint}</span>
        )}
      </span>

      <button
        type="button"
        onClick={() =>
          toast.info("Sponsored", {
            description: "This slot is ready for a real ad creative.",
          })
        }
        className="shrink-0 rounded-full border border-hairline px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors duration-200 ease-house hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
      >
        Learn more
      </button>
    </aside>
  );
}
