"use client"

import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { Flag, Lightbulb, Send, UserPlus } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { DashboardData, FeedItem, FeedItemType } from "@/lib/types"

const TYPE_META: Record<
  FeedItemType,
  { icon: LucideIcon; chip: string; label: string }
> = {
  suggestion: {
    icon: Lightbulb,
    chip: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
    label: "Song request",
  },
  report: {
    icon: Flag,
    chip: "bg-destructive/10 text-destructive",
    label: "Report",
  },
  push: {
    icon: Send,
    chip: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    label: "Push",
  },
  user: {
    icon: UserPlus,
    chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    label: "Listener",
  },
}

function relativeTime(unix: number): string {
  if (unix <= 0) return ""
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unix)
  if (diff < 60) return "just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return new Date(unix * 1000).toLocaleDateString()
}

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={`size-1.5 shrink-0 rounded-full ${ok ? "bg-emerald-500" : "bg-destructive"}`}
      aria-hidden="true"
    />
  )
}

function FeedRow({ item }: { item: FeedItem }) {
  const meta = TYPE_META[item.type] ?? TYPE_META.user
  return (
    <Link
      href={item.href}
      className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/60"
    >
      <span
        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${meta.chip}`}
        aria-hidden="true"
      >
        <meta.icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {meta.label} · {item.detail}
        </span>
      </span>
      <span className="shrink-0 pt-0.5 text-right text-[0.7rem] whitespace-nowrap text-muted-foreground">
        {item.time > 0 ? (
          relativeTime(item.time)
        ) : (
          <Badge variant="outline">Needs review</Badge>
        )}
      </span>
    </Link>
  )
}

/** "System & Community Feed" — moderation/push/signup activity + status footer. */
export function ActivityFeed({
  items,
  system,
}: {
  items: FeedItem[]
  system: DashboardData["system"]
}) {
  const dbOk = system.database === "connected"
  const smtpOk = system.smtp_configured

  return (
    <Card>
      <CardHeader>
        <CardTitle>System &amp; Community Feed</CardTitle>
        <CardDescription>
          Moderation queue, push dispatches and new listener signups
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nothing new — reports, requests and signups will appear here.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.key}>
                <FeedRow item={item} />
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-3 text-[0.7rem] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <StatusDot ok={dbOk} />
            Database {system.database}
          </span>
          <span>PHP {system.php_version}</span>
          <span className="inline-flex items-center gap-1.5">
            <StatusDot ok={smtpOk} />
            SMTP {smtpOk ? "configured" : "not configured"}
          </span>
          <span className="ml-auto">
            {system.app_name} v{system.app_version}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
