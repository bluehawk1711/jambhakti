"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell, ExternalLink, Image as ImageIcon } from "lucide-react";

/**
 * Phone-style notification preview — what listeners will see in their
 * tray. Kept deliberately close to Android's notification layout.
 */
export function PushPreview({
  title,
  message,
  imagePreview,
  appName = "Jambh Bhakti",
  targetLabel,
}: {
  title: string;
  message: string;
  imagePreview?: string | null;
  appName?: string;
  targetLabel?: string;
}) {
  const isEmpty = title.trim() === "" && message.trim() === "";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="size-4 text-primary" /> Preview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-2xl border border-border bg-muted/40 p-3">
          <div className="flex gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Bell className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-xs font-medium text-muted-foreground">
                  {appName}
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  now
                </span>
              </div>
              <p className="line-clamp-2 text-sm font-semibold">
                {title.trim() || (
                  <span className="font-normal italic text-muted-foreground">
                    Notification title…
                  </span>
                )}
              </p>
              <p className="line-clamp-3 text-xs text-muted-foreground">
                {message.trim() || (
                  <span className="italic">Notification message…</span>
                )}
              </p>
              {imagePreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreview}
                  alt="Notification attachment preview"
                  className="mt-2 h-28 w-full rounded-lg object-cover"
                />
              )}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {targetLabel ? (
            <Badge variant="secondary">{targetLabel}</Badge>
          ) : (
            <Badge variant="outline">
              <ImageIcon className="size-3" /> All users
            </Badge>
          )}
          <span className="inline-flex items-center gap-1">
            <ExternalLink className="size-3" /> tap opens the linked target
          </span>
        </div>
        {isEmpty && (
          <p className="mt-2 text-xs text-muted-foreground">
            Fill in the title and message to see the real notification.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
