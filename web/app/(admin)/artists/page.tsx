"use client"

import { ArtistsDirectory } from "@/components/admin/artists/artists-directory"
import { useAutoNew } from "@/lib/use-auto-new"

/** Artists card directory — the only design for this route. */
export default function ArtistsPage() {
  const autoOpenNew = useAutoNew()

  return <ArtistsDirectory autoOpenNew={autoOpenNew} />
}
