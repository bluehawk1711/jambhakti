"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowDownRight, ArrowRight, ArrowUpRight, Radio } from "lucide-react"

import { ActivityFeed } from "@/components/admin/dashboard/activity-feed"
import { GenreDonut } from "@/components/admin/dashboard/genre-donut"
import { MissionHeader } from "@/components/admin/dashboard/mission-header"
import { TopWeek } from "@/components/admin/dashboard/top-week"
import {
  TrendRange,
  TrendsChart,
} from "@/components/admin/dashboard/trends-chart"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useDashboard } from "@/lib/queries"
import type { DashboardStats } from "@/lib/types"

function formatClock(seconds: number): string {
  if (seconds <= 0) return "—"
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

/** Tiny inline sparkline (no recharts) for the stream-plays card. */
function Sparkline({ values }: { values: number[] }) {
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

function DeltaBadge({
  current,
  previous,
}: {
  current: number
  previous: number
}) {
  if (previous <= 0) {
    return (
      <span className="rounded bg-muted px-1.5 py-0.5 text-[0.65rem] font-semibold text-muted-foreground">
        new window
      </span>
    )
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  const up = pct >= 0
  return (
    <span
      className={`flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[0.65rem] font-semibold ${
        up ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
      }`}
    >
      {up ? (
        <ArrowUpRight className="size-3" />
      ) : (
        <ArrowDownRight className="size-3" />
      )}
      {Math.abs(pct)}%
    </span>
  )
}

function KpiLabel({
  children,
  action,
}: {
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
        {children}
      </span>
      {action}
    </div>
  )
}

/** Decorative waveform glyph for the duration card (deterministic heights). */
function WaveGlyph() {
  const heights = [35, 55, 85, 100, 65, 45, 70, 90, 60, 30, 50, 75, 40]
  return (
    <div
      className="flex h-8 items-end justify-between gap-1 px-1"
      aria-hidden="true"
    >
      {heights.map((height, i) => (
        <span
          key={i}
          className={`w-full rounded-sm ${i % 3 === 1 ? "bg-primary" : "bg-muted"}`}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  )
}

/**
 * stitch_ui dashboard view (devotional_audio_administrative_suite/DESIGN.md):
 * KPI bento strip, 8/4 analytics grid, 7/5 operations grid.
 */
export function StitchDashboard() {
  const { data, isPending, isError, refetch, isFetching } = useDashboard()
  const [range, setRange] = useState<TrendRange>("30d")

  if (isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
        <Skeleton className="h-96" />
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <p className="text-sm text-muted-foreground">
          Could not load the dashboard — is the backend running on :8000?
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Retry
        </button>
      </div>
    )
  }

  const stats: DashboardStats = data.stats
  const spark = data.trends.slice(-30).map((t) => t.plays)
  const listenerCapacity =
    (data.counts.users ?? 0) > 0
      ? Math.round((stats.listeners_today / data.counts.users) * 100)
      : 0
  const pendingModeration =
    data.moderation.reports + data.moderation.suggestions

  return (
    <div className="space-y-5">
      <MissionHeader
        data={data}
        range={range}
        onRangeChange={setRange}
        isFetching={isFetching}
      />

      {/* KPI bento strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="@container/card">
          <CardHeader>
            <KpiLabel
              action={
                <DeltaBadge
                  current={stats.plays_30d}
                  previous={stats.plays_prev_30d}
                />
              }
            >
              Total Stream Plays
            </KpiLabel>
            <CardTitle className="text-[1.75rem] leading-9 font-semibold tabular-nums">
              {stats.total_plays.toLocaleString()}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                streams
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Sparkline values={spark} />
            <div className="flex justify-between text-[0.65rem] text-muted-foreground">
              <span>30 days ago</span>
              <span>Today · {stats.plays_today.toLocaleString()} plays</span>
            </div>
          </CardContent>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <KpiLabel
              action={
                <span className="flex items-center gap-1.5 text-[0.65rem] font-semibold text-primary">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                  </span>
                  Live
                </span>
              }
            >
              Active Daily Listeners
            </KpiLabel>
            <CardTitle className="text-[1.75rem] leading-9 font-semibold tabular-nums">
              {stats.listeners_today.toLocaleString()}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                today
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between text-[0.65rem] text-muted-foreground">
              <span>Listener capacity</span>
              <span className="font-semibold text-foreground">
                {listenerCapacity}% capacity
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.min(listenerCapacity, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[0.65rem] text-muted-foreground">
              <span>Yesterday</span>
              <span className="font-semibold text-foreground tabular-nums">
                {stats.listeners_yesterday.toLocaleString()}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <KpiLabel
              action={
                <Link
                  href="/songs"
                  className="flex items-center gap-0.5 text-[0.65rem] font-semibold text-primary hover:underline"
                >
                  Manage
                  <ArrowRight className="size-3" />
                </Link>
              }
            >
              Catalog Tracks
            </KpiLabel>
            <CardTitle className="text-[1.75rem] leading-9 font-semibold tabular-nums">
              {(data.counts.songs ?? 0).toLocaleString()}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                tracks
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="flex items-center justify-between rounded-md bg-muted px-2 py-1.5 text-[0.65rem]">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-1.5 rounded-full bg-primary" />
                Ever streamed
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {stats.active_catalog_pct}%
              </span>
            </div>
            <div className="flex items-center justify-between px-2 py-0.5 text-[0.65rem] text-muted-foreground">
              <span>Pending moderation</span>
              <span className="font-semibold tabular-nums">
                {pendingModeration} waiting
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <KpiLabel>Avg. Listening Duration</KpiLabel>
            <CardTitle className="text-[1.75rem] leading-9 font-semibold tabular-nums">
              {formatClock(stats.avg_track_seconds)}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                per track
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <WaveGlyph />
            <div className="flex justify-between text-[0.65rem] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Radio className="size-3 text-primary" />
                Stream audio quality
              </span>
              <span className="font-semibold text-primary">320kbps</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Analytics: 8/4 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <TrendsChart
            data={data.trends}
            range={range}
            onRangeChange={setRange}
          />
        </div>
        <div className="xl:col-span-4">
          <GenreDonut genres={data.genres} />
        </div>
      </div>

      {/* Operations: 7/5 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <TopWeek songs={data.top_week} />
        </div>
        <div className="lg:col-span-5">
          <ActivityFeed items={data.feed} system={data.system} />
        </div>
      </div>
    </div>
  )
}
