"use client"

import { Activity, CalendarDays } from "lucide-react"

import { ExportDossier } from "@/components/admin/dashboard/export-dossier"
import { type TrendRange } from "@/components/admin/dashboard/trends-chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { DashboardData } from "@/lib/types"

const RANGE_OPTIONS: { value: TrendRange; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "1y", label: "Last 12 months" },
]

/** Mission-control page header: eyebrow, title, range filter, Export Dossier. */
export function MissionHeader({
  data,
  range,
  onRangeChange,
  isFetching,
}: {
  data: DashboardData
  range: TrendRange
  onRangeChange: (range: TrendRange) => void
  isFetching: boolean
}) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[0.68rem] font-semibold tracking-[0.16em] text-primary uppercase">
          <Activity className="size-3.5" aria-hidden="true" />
          Administrative Mission Control
          <span className="h-3 w-px bg-border" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
            </span>
            {isFetching ? "Syncing telemetry…" : "Telemetry synced"}
          </span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Overview &amp; Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Streaming, listener and catalogue telemetry for {data.system.app_name}{" "}
          v{data.system.app_version} · {data.system.package_name}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={range}
          onValueChange={(value) => {
            if (value) onRangeChange(value as TrendRange)
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label="Reporting window"
          >
            <CalendarDays
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <SelectValue placeholder="Last 30 days" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            {RANGE_OPTIONS.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className="rounded-lg"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ExportDossier data={data} />
      </div>
    </div>
  )
}
