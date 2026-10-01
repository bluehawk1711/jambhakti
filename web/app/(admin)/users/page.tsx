"use client"

import { ClassicUsersPage } from "@/components/admin/users/classic-users-page"
import { UsersDirectory } from "@/components/admin/users/users-directory"
import { ViewSwitch } from "@/components/admin/view-switch"
import { useViewPref } from "@/lib/useViewPref"

/**
 * Users route with a persisted design switch: the stitch card directory is
 * the default view, and the original table stays one click away ("restore
 * easily", `admin:users:view` in localStorage).
 */
export default function UsersPage() {
  const [view, setView] = useViewPref<"directory" | "classic">(
    "admin:users:view",
    "directory"
  )

  return (
    <div className="space-y-4">
      <ViewSwitch
        value={view}
        onChange={setView}
        options={[
          { value: "directory", label: "Card directory" },
          { value: "classic", label: "Classic table" },
        ]}
      />
      {view === "directory" ? <UsersDirectory /> : <ClassicUsersPage />}
    </div>
  )
}
