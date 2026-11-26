"use client";

import { useEffect, useState } from "react";
import { Bell, KeyRound, ShieldCheck, Smartphone, Upload } from "lucide-react";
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

function SourceBadge({ source }: { source: "settings" | "env" | "" }) {
  if (source === "settings") {
    return <span className="text-xs text-green-500">Uploaded</span>;
  }
  if (source === "env") {
    return <span className="text-xs text-amber-500">From .env</span>;
  }
  return <span className="text-xs text-muted-foreground">Not configured</span>;
}

/**
 * Push credentials for direct delivery: Firebase service account for FCM and
 * an APNs .p8 key. Secrets are uploaded, stored outside the webroot, and never
 * returned to the browser.
 */
export function PushSettingsCard() {
  const { data, isPending } = usePushSettings();
  const save = useSavePushSettings();

  const [keyId, setKeyId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [bundleId, setBundleId] = useState("");
  const [environment, setEnvironment] = useState<"production" | "sandbox">("production");
  const [fcmFile, setFcmFile] = useState<File | null>(null);
  const [apnsFile, setApnsFile] = useState<File | null>(null);

  useEffect(() => {
    if (!data) return;
    setKeyId(data.apns.key_id);
    setTeamId(data.apns.team_id);
    setBundleId(data.apns.bundle_id);
    setEnvironment(data.apns.environment);
  }, [data]);

  const handleSave = () => {
    if (!data) {
      toast.error("Load the current credentials first");
      return;
    }
    save.mutate(
      {
        apns_key_id: keyId.trim(),
        apns_team_id: teamId.trim(),
        apns_bundle_id: bundleId.trim(),
        apns_environment: environment,
        fcm_service_account: fcmFile,
        apns_key: apnsFile,
      },
      {
        onSuccess: () => {
          setFcmFile(null);
          setApnsFile(null);
          toast.success("Push credentials saved");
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
          <KeyRound className="size-4 text-primary" /> Push credentials
        </CardTitle>
        <CardDescription>
          Direct FCM HTTP v1 for Android and APNs token auth for iOS. No Expo
          push service or third-party relay.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="size-4 text-primary" />
            {data?.devices.total ?? 0} registered device
            {(data?.devices.total ?? 0) === 1 ? "" : "s"}
          </span>
          <span className="text-muted-foreground">
            Android {data?.devices.android ?? 0} · iOS {data?.devices.ios ?? 0}
          </span>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Bell className="size-4 text-primary" /> Firebase Cloud Messaging
              </h3>
              <p className="text-xs text-muted-foreground">
                Upload the service-account JSON from Firebase → Project settings
                → Service accounts.
              </p>
            </div>
            <SourceBadge source={data?.fcm.source ?? ""} />
          </div>

          {data?.fcm.project_id ? (
            <p className="text-xs text-muted-foreground">
              Project <code>{data.fcm.project_id}</code>
              {data.fcm.client_email ? ` · ${data.fcm.client_email}` : ""}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="push-fcm-json">Service account JSON</Label>
            <Input
              id="push-fcm-json"
              type="file"
              accept=".json,application/json"
              onChange={(e) => setFcmFile(e.target.files?.[0] ?? null)}
              disabled={isPending || save.isPending}
            />
            <p className="text-xs text-muted-foreground">
              {data?.fcm.service_account_set
                ? "A service account is stored. Choose a file only to replace it."
                : "Never committed — stored in backend/storage/push/."}
            </p>
          </div>
        </section>

        <section className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="size-4 text-primary" /> Apple Push
                Notifications
              </h3>
              <p className="text-xs text-muted-foreground">
                APNs auth key (.p8), Key ID, Team ID and the app bundle id.
              </p>
            </div>
            <SourceBadge source={data?.apns.source ?? ""} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="push-apns-key-id">Key ID</Label>
              <Input
                id="push-apns-key-id"
                value={keyId}
                onChange={(e) => setKeyId(e.target.value)}
                placeholder="ABC123DEFG"
                disabled={isPending || save.isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="push-apns-team-id">Team ID</Label>
              <Input
                id="push-apns-team-id"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                placeholder="TEAM123456"
                disabled={isPending || save.isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="push-apns-bundle">Bundle ID</Label>
              <Input
                id="push-apns-bundle"
                value={bundleId}
                onChange={(e) => setBundleId(e.target.value)}
                placeholder="com.jambhbhakti.app"
                disabled={isPending || save.isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="push-apns-env">APNs environment</Label>
              <select
                id="push-apns-env"
                value={environment}
                onChange={(e) =>
                  setEnvironment(e.target.value === "sandbox" ? "sandbox" : "production")
                }
                disabled={isPending || save.isPending}
                className="h-7 w-full rounded-md border border-input bg-input/20 px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <option value="production">Production</option>
                <option value="sandbox">Sandbox</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="push-apns-key">APNs .p8 key</Label>
            <Input
              id="push-apns-key"
              type="file"
              accept=".p8,application/pkcs8"
              onChange={(e) => setApnsFile(e.target.files?.[0] ?? null)}
              disabled={isPending || save.isPending}
            />
            <p className="text-xs text-muted-foreground">
              {data?.apns.key_set
                ? "A key is stored. Choose a file only to replace it."
                : "Use the production key for TestFlight/App Store and sandbox for development builds."}
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-xs text-muted-foreground">
            {data?.fcm.configured && data?.apns.configured
              ? "Both platforms are ready to send"
              : "Configure at least one platform before sending"}
          </span>
          <Button onClick={handleSave} disabled={!data || isPending || save.isPending}>
            <Upload className="size-4" />
            {save.isPending ? "Saving…" : "Save credentials"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
