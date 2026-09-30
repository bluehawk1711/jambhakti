"use client"

import * as React from "react"
import { ChevronDown, ChevronUp, X } from "lucide-react"

import MusicPlayerApple from "@/components/music-player-apple"
import { Button } from "@/components/ui/button"
import { useSongs } from "@/lib/queries"
import { toPlayerSong, useAdminPlayer } from "@/lib/store/adminPlayer"

/**
 * Apple-style music player docked to the bottom of the admin shell.
 *
 * Seeds itself with the first visible catalog track so the bar is never empty;
 * "audition" actions elsewhere (songs catalog cards) call `setSong` to swap the
 * track and re-open the bar after a close. Minimize collapses to a slim now
 * playing row (state stays mounted); close hides the bar until the next
 * audition.
 */
export function BottomPlayer() {
  const song = useAdminPlayer((s) => s.song)
  const setSong = useAdminPlayer((s) => s.setSong)
  const seed = useSongs({ page: 1, per_page: 1, status: 1 })
  const [minimized, setMinimized] = React.useState(false)
  const [closed, setClosed] = React.useState(false)

  React.useEffect(() => {
    if (!song && seed.data?.rows[0]) {
      setSong(toPlayerSong(seed.data.rows[0]))
    }
  }, [song, seed.data, setSong])

  // A fresh audition (new song object) re-opens the bar after a close.
  React.useEffect(() => {
    setClosed(false)
  }, [song])

  if (!song || closed) return null

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 pt-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/80"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)" }}
      aria-label="Music player"
    >
      <div className="mx-auto flex w-full max-w-6xl items-start gap-2">
        <div className="min-w-0 flex-1">
          {minimized ? (
            <div className="flex w-full items-center gap-3 rounded-md px-1 py-1">
              {song.album.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={song.album.image}
                  alt=""
                  className="size-9 shrink-0 rounded-md object-cover"
                />
              ) : (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  ♪
                </div>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {song.name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {song.artists.join(", ")}
                </span>
              </span>
            </div>
          ) : (
            <MusicPlayerApple song={song} />
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-1 pt-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={minimized ? "Expand player" : "Minimize player"}
            title={minimized ? "Expand player" : "Minimize player"}
            onClick={() => setMinimized((value) => !value)}
          >
            {minimized ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Close player"
            title="Close player"
            onClick={() => setClosed(true)}
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
