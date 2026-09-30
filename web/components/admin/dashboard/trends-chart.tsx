"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { TrendPoint } from "@/lib/types"

export type TrendRange = "7d" | "30d" | "90d" | "1y"
type Metric = "plays" | "listeners"

const RANGES: { value: TrendRange; label: string; days: number }[] = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "1y", label: "Last 12 months", days: 365 },
]

const chartConfig = {
  plays: { label: "Plays", color: "var(--chart-1)" },
  listeners: { label: "Listeners", color: "var(--chart-5)" },
} satisfies ChartConfig

const dayFmt = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })

const longDayFmt = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })

/** "Streaming Trends & Concurrency" — daily plays/listeners area chart. */
export function TrendsChart({
  data,
  range,
  onRangeChange,
}: {
  data: TrendPoint[]
  range: TrendRange
  onRangeChange: (range: TrendRange) => void
}) {
  const [metric, setMetric] = React.useState<Metric>("plays")

  const days = RANGES.find((r) => r.value === range)?.days ?? 30
  const filtered = React.useMemo(() => data.slice(-days), [data, days])

  const total = filtered.reduce((sum, p) => sum + p[metric], 0)
  const peak = filtered.reduce((max, p) => Math.max(max, p[metric]), 0)
  const peakDay = filtered.find((p) => p[metric] === peak)?.date
  const metricLabel = metric === "plays" ? "Plays" : "Listeners"

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Streaming Trends &amp; Concurrency</CardTitle>
        <CardDescription>
          {metricLabel} per day · window total {total.toLocaleString()}
          {peakDay
            ? ` · peak ${peak.toLocaleString()} on ${longDayFmt(peakDay)}`
            : ""}
        </CardDescription>
        <CardAction className="flex items-center gap-2">
          <ToggleGroup
            multiple={false}
            value={[metric]}
            onValueChange={(value) => {
              const next = value[0]
              setMetric(next === "listeners" ? "listeners" : "plays")
            }}
            variant="outline"
            aria-label="Chart metric"
          >
            <ToggleGroupItem value="plays">Plays</ToggleGroupItem>
            <ToggleGroupItem value="listeners">Listeners</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup
            multiple={false}
            value={[range]}
            onValueChange={(value) => {
              const next = (value[0] ?? "30d") as TrendRange
              if (RANGES.some((r) => r.value === next)) onRangeChange(next)
            }}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-3! lg:flex"
            aria-label="Chart time range"
          >
            {RANGES.map((r) => (
              <ToggleGroupItem key={r.value} value={r.value}>
                {r.value === "1y" ? "1Y" : r.value.replace("d", "D")}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[260px] w-full"
        >
          <AreaChart data={filtered} margin={{ left: 4, right: 8, top: 4 }}>
            <defs>
              <linearGradient id="fillMetric" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={`var(--color-${metric})`}
                  stopOpacity={0.9}
                />
                <stop
                  offset="95%"
                  stopColor={`var(--color-${metric})`}
                  stopOpacity={0.06}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={dayFmt}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => longDayFmt(String(value))}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey={metric}
              type="monotone"
              fill="url(#fillMetric)"
              stroke={`var(--color-${metric})`}
              strokeWidth={2}
              activeDot={{ r: 4 }}
            />
          </AreaChart>
        </ChartContainer>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-4 pb-1 text-xs text-muted-foreground sm:px-0">
          <span>
            Showing the last{" "}
            {RANGES.find((r) => r.value === range)?.days ?? days} days ·{" "}
            {filtered.length} daily points
          </span>
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-(--chart-1)" />
              Plays
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-(--chart-5)" />
              Listeners
            </span>
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
