"use client";

import Image from "next/image";
import { useState } from "react";

import LogoIcon from "@/assets/logo/logo-icon";

/**
 * Bundled copy of the app logo. Kept in `web/public` so every surface has a
 * working image even when the API is unreachable or `app_logo` is unset.
 */
const BRAND_REVISION = "20261215";
export const BRAND_LOGO_FALLBACK = "/brand/jambhbhakti-monogram-20261215.webp";

export function withBrandRevision(src: string): string {
  return `${src}${src.includes("?") ? "&" : "?"}brand=${BRAND_REVISION}`;
}

interface BrandMarkProps {
  /** Logo URL from settings (`tbl_settings.app_logo` via the API). */
  logoUrl?: string;
  /** Classes for the <img> (size, radius, object-fit). */
  imgClassName?: string;
  /** Classes for the bundled monogram, used only if both images fail. */
  fallbackClassName?: string;
}

/**
 * The one place that renders the Jambh Bhakti logo.
 *
 * Order: the logo configured in settings → the bundled copy in
 * `web/public/brand/jambhbhakti-monogram-20261215.webp` → the bundled monogram. That means a missing
 * upload, a dead host or a stale filename all degrade to a real logo instead
 * of a broken-image icon.
 */
export function BrandMark({ logoUrl, imgClassName, fallbackClassName }: BrandMarkProps) {
  const configured = logoUrl?.trim() ?? "";
  const [stage, setStage] = useState<"configured" | "bundled" | "svg">("configured");

  if (stage === "svg") {
    return <LogoIcon className={fallbackClassName} />;
  }

  const configuredSrc = configured ? withBrandRevision(configured) : "";
  const src = stage === "configured" && configuredSrc !== "" ? configuredSrc : BRAND_LOGO_FALLBACK;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    // The bundled mark is 300×300 (displayed 28–40px); the intrinsic size
    // reserves layout space, and next/image resizes + caches the configured
    // backend logo too (originals are 300 KB+ with no cache headers).
    <Image
      src={src}
      alt="Jambh Bhakti"
      width={160}
      height={160}
      className={imgClassName}
      onError={() => setStage(stage === "configured" && configured !== "" ? "bundled" : "svg")}
    />
  );
}
