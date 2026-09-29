"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { usePushSettings, useSavePushSettings } from "@/lib/queries";

/**
 * OneSignal credentials (tbl_settings). The REST key is write-only: the API
 * only returns a masked preview, and a blank field keeps the stored key.
 */
export function PushSettingsCard() {
  const { data, isPending } = usePushSettings();
  const save = useSavePushSettings();

  const [appId, setAppId] = useState("");
  const [restKey, setRestKey] = useState("");

  useEffect(() => {
    if (data) setAppId(data.onesignal_app_id);
  }, [data]);

  const handleSave = () => {
    save.mutate(
      { onesignal_app_id: appId.trim(), onesignal_rest_key: restKey.trim() },
      {
        onSuccess: () => {
          setRestKey("");
          toast.success("OneSignal settings saved");
        },
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : "Save failed"),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4 text-primary" /> OneSignal credentials
        </CardTitle>
        <CardDescription>
          Stored in <code>tbl_settings</code> — used by every send below
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="push-app-id">App ID</Label>
          <Input
            id="push-app-id"
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
            disabled={isPending}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="push-rest-key">REST API key</Label>
          <Input
            id="push-rest-key"
            type="password"
            value={restKey}
            onChange={(e) => setRestKey(e.target.value)}
            placeholder={data?.rest_key_preview || "•••••••• (not set)"}
            autoComplete="off"
            disabled={isPending}
          />
          <p className="text-xs text-muted-foreground">
            Leave blank to keep the current key. Never sent back to the browser.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck
              className={`size-4 ${data?.configured ? "text-green-500" : "text-amber-500"}`}
            />
            {data?.configured
              ? "Configured and ready to send"
              : "Not configured yet"}
          </span>
          <Button onClick={handleSave} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
