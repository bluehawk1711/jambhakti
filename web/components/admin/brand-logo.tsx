"use client";

import LogoIcon from "@/assets/logo/logo-icon";
import { useSettings } from "@/lib/queries";

interface BrandLogoProps {
  /** Classes for the uploaded logo image (`app_logo_url`). */
  imgClassName?: string;
  /** Classes for the SVG fallback when no logo is configured. */
  fallbackClassName?: string;
}

/** Uploaded app logo from settings, falling back to the brand SVG mark. */
export function BrandLogo({ imgClassName, fallbackClassName }: BrandLogoProps) {
  const settings = useSettings();
  const logoUrl = settings.data?.app.app_logo_url?.trim();

  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logoUrl} alt="Jambhakti" className={imgClassName} />
    );
  }

  return <LogoIcon className={fallbackClassName} />;
}
