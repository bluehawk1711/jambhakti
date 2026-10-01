"use client"

import { AlbumsDirectory } from "@/components/admin/albums/albums-directory"
import { useAutoNew } from "@/lib/use-auto-new"

/** Albums card directory — the only design for this route. */
export default function AlbumsPage() {
  const autoOpenNew = useAutoNew()

  return <AlbumsDirectory autoOpenNew={autoOpenNew} />
}
