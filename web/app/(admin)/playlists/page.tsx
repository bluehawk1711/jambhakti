"use client"

import { PlaylistsDirectory } from "@/components/admin/playlists/playlists-directory"
import { useAutoNew } from "@/lib/use-auto-new"

/** Playlists card directory — the only design for this route. */
export default function PlaylistsPage() {
  const autoOpenNew = useAutoNew()

  return <PlaylistsDirectory autoOpenNew={autoOpenNew} />
}
