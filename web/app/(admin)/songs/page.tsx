"use client"

import { ClassicSongsPage } from "@/components/admin/songs/classic-songs-page"
import { SongsCatalogPage } from "@/components/admin/songs/songs-catalog"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Songs route with a persisted design switch: the stitch card catalog is the
 * default view, and the original table stays one click away ("restore easily").
 */
export default function SongsPage() {
  const [view, setView] = useViewPref<"catalog" | "classic">(
    "admin:songs:view",
    "catalog"
  )

  return (
    <div className="space-y-4">
      <ViewSwitch
        value={view}
        onChange={setView}
        options={[
          { value: "catalog", label: "Card catalog" },
          { value: "classic", label: "Classic table" },
        ]}
      />
      {view === "catalog" ? (
        <SongsCatalogPage onClassicView={() => setView("classic")} />
      ) : (
        <ClassicSongsPage />
      )}
    </div>
  )
}
