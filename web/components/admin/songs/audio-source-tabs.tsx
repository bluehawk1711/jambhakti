"use client";

import { CloudUpload, Link2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type AudioSourceType = "server_url" | "local";

interface AudioSourceTabsProps {
  value: AudioSourceType;
  onChange: (value: AudioSourceType) => void;
  url: string;
  onUrlChange: (url: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  /** Stored file name in edit mode — shown until a new pick replaces it. */
  currentFile?: string;
}

const TABS: { id: AudioSourceType; label: string; icon: typeof Link2 }[] = [
  { id: "server_url", label: "Hosted URL", icon: Link2 },
  { id: "local", label: "Upload file", icon: CloudUpload },
];

/**
 * Segmented Hosted-URL / Upload-file picker for the song form.
 * The selected tab drives `mp3_type`; only one source field shows at a time.
 */
export function AudioSourceTabs({
  value,
  onChange,
  url,
  onUrlChange,
  file,
  onFileChange,
  currentFile,
}: AudioSourceTabsProps) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <Label>Audio source</Label>

      <div
        role="tablist"
        aria-label="Audio source"
        className="flex w-fit items-center gap-1 rounded-lg border border-border p-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={value === tab.id}
            onClick={() => {
              if (value === tab.id) return;
              onChange(tab.id);
              onFileChange(null);
            }}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
              value === tab.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <tab.icon className="size-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {value === "server_url" ? (
        <div className="space-y-2">
          <Input
            id="song-url"
            placeholder="https://…/bhajan.mp3"
            value={url}
            onChange={(e) => onUrlChange(e.target.value)}
            aria-label="Audio URL"
          />
          <p className="text-xs text-muted-foreground">
            Direct link to an audio file the app streams from your server or CDN.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="song-audio" className="text-xs font-normal text-muted-foreground">
            Audio file * — mp3, wav, ogg, m4a, aac or flac
          </Label>
          <Input
            id="song-audio"
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.aac,.flac"
            onChange={(e) => {
              onFileChange(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          {file ? (
            <p className="text-xs text-muted-foreground">
              Selected: {file.name} ({Math.round(file.size / 1024 / 1024)} MB)
            </p>
          ) : currentFile ? (
            <p className="text-xs text-muted-foreground">
              Current file: {currentFile} — pick a new one to replace it.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
