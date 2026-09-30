"use client"

import { MissionPage } from "@/components/admin/dashboard/mission-page"
import { StitchDashboard } from "@/components/admin/dashboard/stitch-dashboard"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Dashboard route with a persisted design switch: the stitch_ui restyle is the
 * default view; the mission-control dashboard stays one click away so it can be
 * restored without touching code.
 */
export default function DashboardPage() {
  const [view, setView] = useViewPref<"stitch" | "mission">(
    "admin:dashboard:view",
    "stitch"
  )

  return (
    <div className="space-y-4">
      <ViewSwitch
        value={view}
        onChange={setView}
        options={[
          { value: "stitch", label: "Stitch design" },
          { value: "mission", label: "Mission control" },
        ]}
      />
      {view === "stitch" ? <StitchDashboard /> : <MissionPage />}
    </div>
  )
}
