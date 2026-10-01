"use client"

import { BannersDirectory } from "@/components/admin/banners/banners-directory"
import { useAutoNew } from "@/lib/use-auto-new"

/** Banners card directory — the only design for this route. */
export default function BannersPage() {
  const autoOpenNew = useAutoNew()

  return <BannersDirectory autoOpenNew={autoOpenNew} />
}
