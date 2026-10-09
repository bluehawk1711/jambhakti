"use client";

/**
 * Shared Profile / Settings furniture — the web mirror of mobile's
 * SectionHeading, MenuItem (colored icon chips), AccountCard,
 * LogoutBannerButton and AppFooter, so both screens match the mockups and
 * neither file grows past the 500-line cap.
 */

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Heart, LogOut, Pencil } from "lucide-react";

import { useTranslation } from "@/lib/site/i18n";
import { cn } from "@/lib/utils";

/** Mockup chip colors — brand coral + the palette tokens, purple/yellow literal. */
export type ChipTone = "brand" | "orange" | "green" | "blue" | "purple" | "yellow";

const TONE_BG: Record<ChipTone, string> = {
  brand: "bg-primary/12 text-primary",
  orange: "bg-chart-2/15 text-chart-2",
  green: "bg-chart-4/15 text-chart-4",
  blue: "bg-chart-5/15 text-chart-5",
  purple: "bg-[#8b5cf6]/12 text-[#8b5cf6] dark:text-[#a78bfa]",
  yellow: "bg-[#eab308]/15 text-[#b45309] dark:text-[#eab308]",
};

const TONE_TEXT: Record<ChipTone, string> = {
  brand: "text-primary",
  orange: "text-chart-2",
  green: "text-chart-4",
  blue: "text-chart-5",
  purple: "text-[#8b5cf6] dark:text-[#a78bfa]",
  yellow: "text-[#b45309] dark:text-[#eab308]",
};

/** "• MY MUSIC" — uppercase label with the small primary bullet. */
export function SectionHeading({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "flex items-center gap-2 pt-6 pb-2.5 text-xs font-bold tracking-[0.1em] text-subtle uppercase",
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-[2px] bg-primary" />
      {label}
    </h2>
  );
}

/** Hairline card whose rows separate themselves — one source of truth. */
export function MenuCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-hairline bg-elevated [&>*+*]:border-t [&>*+*]:border-hairline">
      {children}
    </div>
  );
}

interface MenuRowProps {
  icon: ComponentType<{ className?: string }>;
  tone?: ChipTone;
  label: string;
  sub?: string;
  value?: ReactNode;
  /** Small pill next to the label (e.g. the mockup's "Latest" badge). */
  badge?: ReactNode;
  /** Right-hand slot replacing value + chevron (e.g. the ThemeToggle). */
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
}

/** Row with a colored icon chip — the mockup's MenuItem / SettingRow. */
export function MenuRow({
  icon: Icon,
  tone = "brand",
  label,
  sub,
  value,
  badge,
  trailing,
  href,
  onClick,
  chevron = false,
  danger = false,
}: MenuRowProps) {
  const body = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          danger ? "bg-destructive/12 text-destructive" : TONE_BG[tone],
        )}
      >
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "truncate text-sm font-semibold",
              danger && "text-destructive",
            )}
          >
            {label}
          </span>
          {badge}
        </span>
        {sub && <span className="block truncate text-xs text-subtle">{sub}</span>}
      </span>
      {trailing ??
        (value !== undefined && (
          <span className="max-w-40 truncate text-xs text-subtle">{value}</span>
        ))}
      {chevron && !trailing && (
        <ChevronRight className="size-4 shrink-0 text-subtle" />
      )}
    </>
  );

  const className =
    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-200 ease-house hover:bg-subtle/10 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none";

  if (href) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}

/**
 * Gradient brand avatar (GRADIENTS.brand from mobile/theme/globals.ts) with
 * the optional green "online" dot from the Profile mockup.
 */
export function ProfileAvatar({
  name,
  online = false,
  className,
  textClass = "text-3xl font-bold",
}: {
  name: string;
  online?: boolean;
  className?: string;
  textClass?: string;
}) {
  const initial = (name || "U").trim().charAt(0).toUpperCase();
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span className="flex size-full items-center justify-center rounded-full bg-[linear-gradient(135deg,#ff6b00_0%,#ff8c33_55%,#ffb366_100%)] text-white shadow-[0_10px_26px_-10px_rgba(255,107,0,0.7)] ring-3 ring-primary/25">
        <span className={textClass}>{initial}</span>
      </span>
      {online && (
        <span
          aria-hidden
          className="absolute right-0 bottom-0 size-4 rounded-full bg-chart-4 ring-[3px] ring-background"
        />
      )}
    </span>
  );
}

export interface ProfileStat {
  icon: ComponentType<{ className?: string }>;
  tone?: ChipTone;
  value: string;
  label: string;
}

/** Three-up Favorites / Playlists / Listened card from the Profile mockup. */
export function StatsCard({ stats }: { stats: ProfileStat[] }) {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-2xl border border-hairline bg-elevated">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className={cn(
            "flex flex-col items-center gap-1 px-2 py-4",
            index > 0 && "border-l border-hairline",
          )}
        >
          <stat.icon className={cn("size-5", TONE_TEXT[stat.tone ?? "brand"])} />
          <span className="text-xl font-bold tabular-nums">{stat.value}</span>
          <span className="text-xs text-subtle">{stat.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Full-width outlined destructive banner shared by Profile and Settings. */
export function LogoutBannerButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/35 px-4 py-3.5 text-sm font-bold text-destructive transition-colors duration-200 ease-house hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive/40 focus-visible:outline-none"
    >
      <LogOut className="size-4.5" />
      {label}
    </button>
  );
}

const PORTFOLIO_URL = "https://gaurav-dadhich-portfolio.vercel.app/";

/**
 * Shared footer: brand pill ("Jambhakti ♥ Made with devotion") plus the
 * tappable "Developed by Gaurav Dadhich" credit line.
 */
export function AppFooter({ brandName = "Jambhakti" }: { brandName?: string }) {
  const { t } = useTranslation();
  return (
    <div className="mt-6 flex flex-col items-center gap-2 pb-2">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-elevated px-3.5 py-2 text-xs">
        <Heart className="size-3.5 fill-primary text-primary" />
        <span className="font-bold">{brandName}</span>
        <span className="text-subtle">• {t("settings.madeWith")}</span>
      </span>
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[11px] text-subtle underline-offset-4 transition-colors duration-200 ease-house hover:text-foreground hover:underline"
      >
        {t("settings.developedBy")}{" "}
        <span className="font-semibold text-foreground/80">Gaurav Dadhich</span>
      </a>
    </div>
  );
}

/** Settings header card: avatar + identity + Edit pill + counts summary. */
export function AccountSummaryCard({
  name,
  email,
  favoriteCount,
  playlistCount,
  editHref = "/profile/edit",
}: {
  name: string;
  email: string;
  favoriteCount: number;
  playlistCount: number;
  editHref?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-hairline bg-elevated p-4">
      <div className="flex items-center gap-3">
        <ProfileAvatar name={name} className="size-13" textClass="text-xl font-bold" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-subtle">{email}</p>
        </div>
        <Link
          href={editHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-colors duration-200 ease-house hover:bg-primary/90"
        >
          <Pencil className="size-3.5" />
          {t("settings.edit")}
        </Link>
      </div>
      <p className="mt-3 text-xs text-subtle">
        {t("settings.accountSummary", undefined, {
          favorites: favoriteCount,
          playlists: playlistCount,
        })}
      </p>
    </div>
  );
}
