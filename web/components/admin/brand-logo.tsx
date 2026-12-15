"use client";

import { BrandMark } from "@/components/brand-mark";
import { useSettings } from "@/lib/queries";

interface BrandLogoProps {
  /** Classes for the uploaded logo image (`app_logo_url`). */
  imgClassName?: string;
  /** Classes for the bundled monogram fallback when no logo is configured. */
  fallbackClassName?: string;
}

/** Uploaded app logo from settings, with the bundled public copy as backup. */
export function BrandLogo({ imgClassName, fallbackClassName }: BrandLogoProps) {
  const settings = useSettings();
  const logoUrl = settings.data?.app.app_logo_url?.trim();

  return (
    <BrandMark
      logoUrl={logoUrl}
      imgClassName={imgClassName}
      fallbackClassName={fallbackClassName}
    />
  );
}
