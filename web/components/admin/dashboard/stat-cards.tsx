"use client"

import Link from "next/link"
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Disc3,
  Play,
  Radio,
  Users,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { DashboardStats, TrendPoint } from "@/lib/types"

/** Badge showing the change between two windows (30d vs prior 30d, today vs yesterday). */
function DeltaBadge({
  current,
  previous,
  zeroLabel = "no prior window",
}: {
  current: number
  previous: number
  zeroLabel?: string
}) {
  if (previous <= 0) {
    return <Badge variant="outline">{zeroLabel}</Badge>
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  const up = pct >= 0
  return (
    <Badge
      variant="outline"
      className={
        up ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
      }
    >
      {up ? <ArrowUpRight /> : <ArrowDownRight />}
      {Math.abs(pct)}%
    </Badge>
  )
}

/** Tiny inline sparkline (no recharts) for the avg-duration card. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const w = 96
  const h = 28
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w
      const y = h - 2 - ((v - min) / span) * (h - 4)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-24" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke="var(--chart-1)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function formatClock(seconds: number): string {
  if (seconds <= 0) return "—"
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, "0")}`
}

/** Mission-control headline cards: plays, listeners, catalog, activity, duration. */
export function StatCards({
  stats,
  counts,
  trends,
}: {
  stats: DashboardStats
  counts: Record<string, number>
  trends: TrendPoint[]
}) {
  const spark = trends.slice(-30).map((t) => t.plays)
  const songs = counts.songs ?? 0

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Total Stream Plays</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.total_plays.toLocaleString()}
          </CardTitle>
          <CardAction>
            <DeltaBadge
              current={stats.plays_30d}
              previous={stats.plays_prev_30d}
            />
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
          <span className="line-clamp-1 font-medium text-foreground">
            {stats.plays_30d.toLocaleString()} plays in the last 30 days
          </span>
          <span>Lifetime across the whole catalogue</span>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Active Daily Listeners</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.listeners_today.toLocaleString()}
          </CardTitle>
          <CardAction>
            <DeltaBadge
              current={stats.listeners_today}
              previous={stats.listeners_yesterday}
              zeroLabel="baseline day"
            />
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
          <span className="line-clamp-1 font-medium text-foreground">
            Yesterday: {stats.listeners_yesterday.toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Radio className="size-3 text-primary" />
            Distinct listeners in the last 24h
          </span>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Catalog Tracks</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {songs.toLocaleString()}
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="gap-1">
              <Play />
              {stats.total_plays.toLocaleString()} plays
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="text-xs">
          <Link
            href="/songs"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Manage catalogue
            <ArrowRight className="size-3" />
          </Link>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Active Catalog</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {stats.active_catalog_pct}%
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="gap-1">
              <Users />
              {stats.listeners_today.toLocaleString()} today
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-2 text-xs text-muted-foreground">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-(--chart-1)"
              style={{ width: `${Math.min(stats.active_catalog_pct, 100)}%` }}
            />
          </div>
          <span>Share of tracks played at least once</span>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Avg Listening Duration</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {formatClock(stats.avg_track_seconds)}
          </CardTitle>
          <CardAction>
            <Sparkline values={spark} />
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
          <span className="line-clamp-1 font-medium text-foreground">
            Mean track length
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Disc3 className="size-3 text-primary" />
            Sparkline: plays over the last 30 days
          </span>
        </CardFooter>
      </Card>
    </div>
  )
}
