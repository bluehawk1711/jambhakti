"use client"

import { CategoriesDirectory } from "@/components/admin/categories/categories-directory"
import { useAutoNew } from "@/lib/use-auto-new"

/** Categories card directory — the only design for this route. */
export default function CategoriesPage() {
  const autoOpenNew = useAutoNew()

  return <CategoriesDirectory autoOpenNew={autoOpenNew} />
}
