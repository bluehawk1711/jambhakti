"use client";

/**
 * StatCard — label + big number + icon (home Statistics block).
 */

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-hairline bg-elevated px-4 py-3.5 transition-colors duration-200 ease-house hover:border-primary/30",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
          {label}
        </p>
        <p className="mt-0.5 text-2xl leading-none font-bold tracking-tight tabular-nums">
          {value}
        </p>
        {hint && <p className="mt-1 truncate text-[11px] text-subtle">{hint}</p>}
      </div>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
        <Icon className="size-4" />
      </span>
    </div>
  );
}
