"use client"

import { PushComposer } from "@/components/admin/push/composer"
import { PushHistory } from "@/components/admin/push/history-card"

export default function PushPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
          Notifications
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Push notifications
        </h1>
        <p className="text-sm text-muted-foreground">
          Send a one-off broadcast to app users through Firebase Cloud Messaging
          (Android) and APNs (iOS). Credentials are managed in Settings.
        </p>
      </div>

      <PushComposer />

      <PushHistory />
    </div>
  )
}
