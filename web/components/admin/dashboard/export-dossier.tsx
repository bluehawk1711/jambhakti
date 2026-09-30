"use client"

import { Download, FileSpreadsheet } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { downloadCsv, type CsvRow } from "@/lib/csv"
import type { DashboardData } from "@/lib/types"

/** Week-over-week delta as a display string. */
function deltaLabel(plays: number, prev: number): string {
  if (prev > 0) return `${Math.round(((plays - prev) / prev) * 100)}%`
  return plays > 0 ? "new" : "0%"
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10)
}

// ---------------------------------------------------------------- datasets

function statsRows(d: DashboardData): CsvRow[] {
  return [
    ["Metric", "Value"],
    ["Total stream plays", d.stats.total_plays],
    ["Plays today", d.stats.plays_today],
    ["Plays (last 30 days)", d.stats.plays_30d],
    ["Plays (previous 30 days)", d.stats.plays_prev_30d],
    ["Listeners today", d.stats.listeners_today],
    ["Listeners yesterday", d.stats.listeners_yesterday],
    ["Avg track length (seconds)", d.stats.avg_track_seconds],
    ["Active catalog (%)", d.stats.active_catalog_pct],
    ["Catalog songs", d.counts.songs ?? 0],
    ["Registered listeners", d.counts.users ?? 0],
    ["Active users (5 min)", d.active_users],
    ["Pending reports", d.moderation.reports],
    ["Pending suggestions", d.moderation.suggestions],
  ]
}

function trendsRows(d: DashboardData): CsvRow[] {
  return [
    ["Date", "Plays", "Listeners"],
    ...d.trends.map((t) => [t.date, t.plays, t.listeners] as CsvRow),
  ]
}

function genresRows(d: DashboardData): CsvRow[] {
  return [
    ["Genre", "Songs", "Plays"],
    ...d.genres.map((g) => [g.name, g.songs, g.plays] as CsvRow),
  ]
}

function topWeekRows(d: DashboardData): CsvRow[] {
  return [
    [
      "Rank",
      "Song ID",
      "Title",
      "Plays (7d)",
      "Plays (previous 7d)",
      "WoW delta",
    ],
    ...d.top_week.map((s, i) => [
      i + 1,
      s.id,
      s.title,
      s.plays,
      s.prev,
      deltaLabel(s.plays, s.prev),
    ]),
  ]
}

function topSongsRows(d: DashboardData): CsvRow[] {
  return [
    ["Song ID", "Title", "Views", "Downloads", "Rating"],
    ...d.top_songs.map(
      (s) => [s.id, s.title, s.views, s.downloads, s.rating] as CsvRow
    ),
  ]
}

function recentUsersRows(d: DashboardData): CsvRow[] {
  return [
    ["Listener ID", "Name", "Email", "Registered", "Status"],
    ...d.recent_users.map((u) => [
      u.id,
      u.name,
      u.email,
      u.registered_on
        ? new Date(u.registered_on * 1000).toISOString().slice(0, 10)
        : "",
      u.status === 1 ? "Active" : "Disabled",
    ]),
  ]
}

function feedRows(d: DashboardData): CsvRow[] {
  return [
    ["Type", "Title", "Detail", "Time"],
    ...d.feed.map((f) => [
      f.type,
      f.title,
      f.detail,
      f.time > 0 ? new Date(f.time * 1000).toISOString() : "",
    ]),
  ]
}

function completeRows(d: DashboardData): CsvRow[] {
  return [
    [`${d.system.app_name} admin dossier`],
    ["Generated", new Date().toISOString()],
    [],
    ["# Headline stats"],
    ...statsRows(d),
    [],
    ["# Daily trends"],
    ...trendsRows(d),
    [],
    ["# Genre taxonomy"],
    ...genresRows(d),
    [],
    ["# Top tracks this week"],
    ...topWeekRows(d),
    [],
    ["# Lifetime top songs"],
    ...topSongsRows(d),
    [],
    ["# Recent listeners"],
    ...recentUsersRows(d),
    [],
    ["# System & community feed"],
    ...feedRows(d),
  ]
}

interface Dataset {
  label: string
  file: string
  rows: (d: DashboardData) => CsvRow[]
}

const DATASETS: Dataset[] = [
  {
    label: "Complete dossier (all sections)",
    file: "dossier-complete",
    rows: completeRows,
  },
  { label: "Headline stats", file: "dossier-stats", rows: statsRows },
  {
    label: "Daily trends (365 days)",
    file: "dossier-trends",
    rows: trendsRows,
  },
  { label: "Genre taxonomy", file: "dossier-genres", rows: genresRows },
  {
    label: "Top tracks this week",
    file: "dossier-top-week",
    rows: topWeekRows,
  },
  {
    label: "Lifetime top songs",
    file: "dossier-top-songs",
    rows: topSongsRows,
  },
  {
    label: "Recent listeners",
    file: "dossier-recent-users",
    rows: recentUsersRows,
  },
  { label: "System & community feed", file: "dossier-feed", rows: feedRows },
]

// ---------------------------------------------------------------- component

/** Orange "Export Dossier" dropdown — client-side CSV via Blob, no backend call. */
export function ExportDossier({ data }: { data: DashboardData }) {
  const run = (dataset: Dataset) => {
    const rows = dataset.rows(data)
    const filename = `${dataset.file}-${stamp()}.csv`
    downloadCsv(filename, rows)
    toast.success(`Exported ${dataset.label}`, {
      description: `${Math.max(rows.length - 1, 0)} rows · ${filename}`,
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button className="gap-1.5" aria-label="Export dossier as CSV" />
        }
      >
        <Download className="size-3.5" />
        Export Dossier
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Export dossier (CSV)</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => run(DATASETS[0])}>
          <FileSpreadsheet className="text-primary" />
          {DATASETS[0].label}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {DATASETS.slice(1).map((dataset) => (
          <DropdownMenuItem key={dataset.file} onClick={() => run(dataset)}>
            {dataset.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
