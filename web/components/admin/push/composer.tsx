"use client";

import { useMemo, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { PushPreview } from "@/components/admin/push/preview-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Combobox from "@/components/ui/smoothui/combobox";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiGet } from "@/lib/api";
import { useFormOptions, usePushSend } from "@/lib/queries";
import type { PushDryRunResult, PushSendResult } from "@/lib/types";

type TargetType = "all" | "category" | "artist" | "album" | "song" | "link";

const TARGET_TYPES: { value: TargetType; label: string }[] = [
  { value: "all", label: "All users" },
  { value: "category", label: "Category" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
  { value: "song", label: "Song" },
  { value: "link", label: "External link" },
];

/** Async song search for the target picker (title match, top 8). */
async function searchSongs(query: string) {
  const result = await apiGet<{ rows: { id: number; mp3_title: string }[] }>(
    "list_songs",
    { search: query, per_page: 8 },
  );
  return result.rows.map((row) => ({
    label: row.mp3_title,
    value: String(row.id),
  }));
}

/**
 * Manual push composer — one notification per explicit Send, confirmed
 * before dispatch. No scheduling by design (see admin-plan.md Phase F).
 */
export function PushComposer() {
  const options = useFormOptions();
  const send = usePushSend();

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [targetType, setTargetType] = useState<TargetType>("all");
  const [targetId, setTargetId] = useState("");
  const [externalLink, setExternalLink] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastResult, setLastResult] = useState<
    (PushSendResult | PushDryRunResult) | null
  >(null);

  const imagePreview = useMemo(
    () => (image ? URL.createObjectURL(image) : null),
    [image],
  );

  const categoryOptions = useMemo(
    () =>
      (options.data?.categories ?? []).map((c) => ({
        label: c.name,
        value: String(c.id),
      })),
    [options.data],
  );
  const artistOptions = useMemo(
    () =>
      (options.data?.artists ?? []).map((a) => ({
        label: a.name,
        value: String(a.id),
      })),
    [options.data],
  );
  const albumOptions = useMemo(
    () =>
      (options.data?.albums ?? []).map((a) => ({
        label: a.name,
        value: String(a.id),
      })),
    [options.data],
  );

  const targetLabel = useMemo(() => {
    if (targetType === "all") return undefined;
    if (targetType === "link") return externalLink || undefined;
    const pools: Record<string, { label: string; value: string }[]> = {
      category: categoryOptions,
      artist: artistOptions,
      album: albumOptions,
      song: [],
    };
    const hit = pools[targetType]?.find((o) => o.value === targetId);
    return hit ? `${TARGET_TYPES.find((t) => t.value === targetType)?.label}: ${hit.label}` : "…";
  }, [targetType, targetId, externalLink, categoryOptions, artistOptions, albumOptions]);

  const isValid =
    title.trim() !== "" &&
    message.trim() !== "" &&
    (targetType === "all" ||
      targetType === "link" ||
      targetId !== "") &&
    (targetType !== "link" || externalLink.trim() !== "");

  const buildVars = (dry_run = false) => ({
    title: title.trim(),
    message: message.trim(),
    cat_id: targetType === "category" && targetId ? Number(targetId) : undefined,
    artist_id: targetType === "artist" && targetId ? Number(targetId) : undefined,
    album_id: targetType === "album" && targetId ? Number(targetId) : undefined,
    song_id: targetType === "song" && targetId ? Number(targetId) : undefined,
    external_link: targetType === "link" ? externalLink.trim() : undefined,
    image,
    dry_run,
  });

  const handleError = (error: unknown) =>
    toast.error(error instanceof ApiError ? error.message : "Request failed");

  /** Dry run: validates + previews the exact payload without sending. */
  const handleDryRun = () => {
    if (!isValid) {
      toast.error("Fill in the title, message and target first");
      return;
    }
    send.mutate(buildVars(true), {
      onSuccess: (result) => {
        setLastResult(result);
        toast.success("Dry run OK — nothing was sent");
      },
      onError: handleError,
    });
  };

  const handleSend = () => {
    setConfirmOpen(false);
    send.mutate(buildVars(false), {
      onSuccess: (result) => {
        if ("dry_run" in result) return;
        setLastResult(result);
        toast.success(
          result.failed > 0
            ? `${result.recipients.toLocaleString()} delivered, ${result.failed.toLocaleString()} failed`
            : `Push sent to ${result.recipients.toLocaleString()} device${result.recipients === 1 ? "" : "s"}`,
        );
        setTitle("");
        setMessage("");
        setImage(null);
        setTargetId("");
        setExternalLink("");
      },
      onError: handleError,
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="size-4 text-primary" /> Compose notification
          </CardTitle>
          <CardDescription>
            Manual sends only — nothing is scheduled or automated
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="push-title">Title</Label>
            <Input
              id="push-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New bhajans added"
              maxLength={255}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="push-message">Message</Label>
            <Textarea
              id="push-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Listen to this week's fresh devotional releases."
              rows={3}
            />
          </div>

          {/* Target */}
          <div className="space-y-2">
            <Label htmlFor="push-target-type">Target (deep link)</Label>
            <div className="flex flex-wrap gap-1.5">
              {TARGET_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => {
                    setTargetType(t.value);
                    setTargetId("");
                  }}
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                    targetType === t.value
                      ? "bg-primary text-primary-foreground"
                      : "border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Broadcasts go to every registered device. This choice sets the
              notification label and deep link only.
            </p>
          </div>

          {targetType !== "all" && targetType !== "link" && (
            <div className="space-y-2">
              <Label>
                {TARGET_TYPES.find((t) => t.value === targetType)?.label}
              </Label>
              {targetType === "song" ? (
                <Combobox
                  aria-label="Song"
                  placeholder="Search songs…"
                  searchPlaceholder="Type a song title…"
                  emptyText="No songs found"
                  value={targetId}
                  onValueChange={setTargetId}
                  onSearch={searchSongs}
                  options={[]}
                />
              ) : (
                <Combobox
                  aria-label={targetType}
                  placeholder={`Select ${targetType}…`}
                  searchPlaceholder="Search…"
                  emptyText="No results"
                  value={targetId}
                  onValueChange={setTargetId}
                  options={
                    targetType === "category"
                      ? categoryOptions
                      : targetType === "artist"
                        ? artistOptions
                        : albumOptions
                  }
                />
              )}
            </div>
          )}

          {targetType === "link" && (
            <div className="space-y-2">
              <Label htmlFor="push-link">External link</Label>
              <Input
                id="push-link"
                value={externalLink}
                onChange={(e) => setExternalLink(e.target.value)}
                placeholder="https://music.jambhbhakti.com/…"
                inputMode="url"
              />
              <p className="text-xs text-muted-foreground">
                Opened when the notification is tapped (http/https only)
              </p>
            </div>
          )}

          {/* Image */}
          <div className="space-y-2">
            <Label>Big picture (optional)</Label>
            <ImageUpload
              file={image}
              onChange={setImage}
              hint="Recommended 600×293 · PNG or JPG (Android; iOS needs a Notification Service Extension)"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={!isValid || send.isPending}
            >
              <Send className="size-4" />
              {send.isPending ? "Sending…" : "Send push"}
            </Button>
            <Button
              variant="outline"
              onClick={handleDryRun}
              disabled={!isValid || send.isPending}
            >
              <Sparkles className="size-4" /> Dry run
            </Button>
            {lastResult && "dry_run" in lastResult && (
              <Badge variant="secondary">Last dry run passed</Badge>
            )}
          </div>

          {lastResult && "dry_run" in lastResult && (
            <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-xs">
              {JSON.stringify(lastResult.payload, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>

      <PushPreview
        title={title}
        message={message}
        imagePreview={imagePreview}
        targetLabel={targetLabel}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Send this push notification?"
        description={
          targetType === "all"
            ? "Every subscribed device will receive this immediately. This cannot be undone."
            : `Devices subscribed to this audience will receive this immediately. This cannot be undone.`
        }
        confirmLabel="Send now"
        onConfirm={handleSend}
        pending={send.isPending}
      />
    </div>
  );
}
