"use client"

import { Cell, Pie, PieChart } from "recharts"

import {
  Card,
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
import type { GenreSlice } from "@/lib/types"

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

const MAX_LEGEND = 6

interface Slice extends GenreSlice {
  value: number
}

/** "Plays by genre" — donut of lifetime plays per category with a % legend. */
export function GenreDonut({ genres }: { genres: GenreSlice[] }) {
  const totalPlays = genres.reduce((sum, g) => sum + g.plays, 0)
  const totalSongs = genres.reduce((sum, g) => sum + g.songs, 0)

  const top = genres.slice(0, MAX_LEGEND)
  const rest = genres.slice(MAX_LEGEND)
  const slices: Slice[] = top.map((g) => ({ ...g, value: g.plays }))
  if (rest.length > 0) {
    slices.push({
      name: `Other (${rest.length})`,
      songs: rest.reduce((sum, g) => sum + g.songs, 0),
      plays: rest.reduce((sum, g) => sum + g.plays, 0),
      value: rest.reduce((sum, g) => sum + g.plays, 0),
    })
  }

  const config: ChartConfig = {}
  slices.forEach((slice, i) => {
    config[slice.name] = { label: slice.name, color: COLORS[i % COLORS.length] }
  })

  const pct = (plays: number) =>
    totalPlays > 0 ? Math.round((plays / totalPlays) * 100) : 0

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Plays by genre</CardTitle>
        <CardDescription>
          Share of lifetime plays by category · {totalSongs.toLocaleString()}{" "}
          songs
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {slices.length === 0 || totalPlays === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No plays recorded yet — plays appear here once listeners start
            streaming.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative shrink-0">
              <ChartContainer
                config={config}
                className="aspect-square h-44 w-44"
                aria-label="Genre plays donut chart"
              >
                <PieChart>
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value, name) => [
                          `${Number(value).toLocaleString()} plays`,
                          String(name),
                        ]}
                      />
                    }
                  />
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {slices.map((slice, i) => (
                      <Cell key={slice.name} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-semibold tabular-nums">
                  {totalPlays.toLocaleString()}
                </span>
                <span className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">
                  plays
                </span>
              </div>
            </div>

            <ul className="w-full min-w-0 flex-1 space-y-1.5">
              {slices.map((slice, i) => (
                <li
                  key={slice.name}
                  className="flex items-center gap-2 text-xs"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {slice.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {slice.songs} songs
                  </span>
                  <span className="w-10 shrink-0 text-right font-medium tabular-nums">
                    {pct(slice.plays)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
