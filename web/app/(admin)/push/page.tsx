"use client";

import { PushComposer } from "@/components/admin/push/composer";
import { PushHistory } from "@/components/admin/push/history-card";
import { PushSettingsCard } from "@/components/admin/push/settings-card";

export default function PushPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Push notifications</h1>
        <p className="text-sm text-muted-foreground">
          Manual, one-off broadcasts via OneSignal — no scheduling, ever
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <PushComposer />
        </div>
        <div className="space-y-4 xl:col-span-2">
          <PushSettingsCard />
        </div>
      </div>

      <PushHistory />
    </div>
  );
}
