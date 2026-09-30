"use client"

import { useState } from "react"

import { ActivityFeed } from "@/components/admin/dashboard/activity-feed"
import { GenreDonut } from "@/components/admin/dashboard/genre-donut"
import { MissionHeader } from "@/components/admin/dashboard/mission-header"
import { StatCards } from "@/components/admin/dashboard/stat-cards"
import { TopWeek } from "@/components/admin/dashboard/top-week"
import {
  TrendsChart,
  type TrendRange,
} from "@/components/admin/dashboard/trends-chart"
import { Skeleton } from "@/components/ui/skeleton"
import { useDashboard } from "@/lib/queries"

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
      <Skeleton className="h-[380px]" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Skeleton className="h-80 xl:col-span-2" />
        <Skeleton className="h-80 xl:col-span-3" />
      </div>
      <Skeleton className="h-72" />
    </div>
  )
}

/**
 * Mission-control dashboard (first redesign) — kept as the restore path for
 * the stitch_ui restyle (page.tsx toggles between the two views).
 */
export function MissionPage() {
  const { data, isPending, isError, refetch, isFetching } = useDashboard()
  const [range, setRange] = useState<TrendRange>("30d")

  if (isPending) {
    return <DashboardSkeleton />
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

  return (
    <div className="space-y-6">
      <MissionHeader
        data={data}
        range={range}
        onRangeChange={setRange}
        isFetching={isFetching}
      />

      <StatCards stats={data.stats} counts={data.counts} trends={data.trends} />

      <TrendsChart data={data.trends} range={range} onRangeChange={setRange} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <GenreDonut genres={data.genres} />
        </div>
        <div className="xl:col-span-3">
          <TopWeek songs={data.top_week} />
        </div>
      </div>

      <ActivityFeed items={data.feed} system={data.system} />
    </div>
  )
}
