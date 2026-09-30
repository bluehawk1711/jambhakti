"use client"

import { ArrowDownRight, ArrowUpRight, Disc3 } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { TopWeekSong } from "@/lib/types"

function DeltaBadge({ plays, prev }: { plays: number; prev: number }) {
  if (prev <= 0) {
    return plays > 0 ? <Badge>New</Badge> : <Badge variant="outline">—</Badge>
  }
  const pct = Math.round(((plays - prev) / prev) * 100)
  if (pct === 0) {
    return <Badge variant="outline">±0%</Badge>
  }
  const up = pct > 0
  return (
    <Badge
      variant="outline"
      className={
        up
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-destructive/10 text-destructive"
      }
    >
      {up ? <ArrowUpRight /> : <ArrowDownRight />}
      {Math.abs(pct)}%
    </Badge>
  )
}

/** "Top Performing Tracks This Week" — plays in the last 7d vs the prior 7d. */
export function TopWeek({ songs }: { songs: TopWeekSong[] }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Top Performing Tracks This Week</CardTitle>
        <CardDescription>
          Plays in the last 7 days vs the previous week
        </CardDescription>
      </CardHeader>
      <CardContent>
        {songs.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No plays this week yet — stream a track to populate the ranking.
          </p>
        ) : (
          <ol className="divide-y divide-border/60">
            {songs.map((song, index) => (
              <li key={song.id} className="flex items-center gap-3 py-3">
                <span className="w-5 shrink-0 text-center text-sm font-semibold text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                {song.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={song.thumbnail}
                    alt=""
                    className="size-10 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Disc3 className="size-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{song.title}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {song.plays.toLocaleString()} plays
                    {song.prev > 0
                      ? ` · ${song.prev.toLocaleString()} last week`
                      : ""}
                  </p>
                </div>
                <DeltaBadge plays={song.plays} prev={song.prev} />
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
