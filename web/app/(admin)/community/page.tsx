"use client"

import { ClassicCommunityPage } from "@/components/admin/community/classic-community-page"
import { CommunityModeration } from "@/components/admin/community/community-moderation"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Community route with a persisted design switch: the stitch review queue is
 * the default view, and the original tabbed list stays one click away
 * ("restore easily", `admin:community:view` in localStorage).
 */
export default function CommunityPage() {
  const [view, setView] = useViewPref<"queue" | "classic">(
    "admin:community:view",
    "queue"
  )

  return (
    <div className="space-y-4">
      <ViewSwitch
        value={view}
        onChange={setView}
        options={[
          { value: "queue", label: "Review queue" },
          { value: "classic", label: "Classic tabs" },
        ]}
      />
      {view === "queue" ? <CommunityModeration /> : <ClassicCommunityPage />}
    </div>
  )
}
