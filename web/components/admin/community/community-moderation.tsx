"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowUpRight,
  Flag,
  Lightbulb,
  MessageSquareWarning,
  Sparkles,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api"
import { useModerationDelete, useReports, useSuggestions } from "@/lib/queries"
import type { ReportRow, SuggestionRow } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useUrlPage } from "@/lib/use-url-page"

type Queue = "reports" | "suggestions"
type PendingDelete = {
  type: "report" | "suggestion"
  id: number
  label: string
} | null

/**
 * "Community Moderation & Submissions" — the stitch_ui review-queue view:
 * segmented queue switcher with live counts, submission cards with submitter
 * headers and action footers (no KPI stat cards).
 *
 * Shares the `reports` / `suggestions` query keys with the classic view, so
 * switching designs never refetches.
 */
export function CommunityModeration() {
  const [queue, setQueue] = useState<Queue>("reports")
  // One URL param per queue so both queues keep independent deep links.
  const [reportPage, setReportPage] = useUrlPage()
  const [suggestionPage, setSuggestionPage] = useUrlPage("spage")
  const reports = useReports({ page: reportPage, per_page: 12 })
  const suggestions = useSuggestions({ page: suggestionPage, per_page: 12 })
  const remove = useModerationDelete()
  const [pending, setPending] = useState<PendingDelete>(null)

  const confirm = () => {
    if (!pending) return
    remove.mutate(
      { type: pending.type, id: pending.id },
      {
        onSuccess: () => {
          toast.success(
            pending.type === "report"
              ? "Report resolved"
              : "Suggestion dismissed"
          )
          setPending(null)
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Action failed"
          ),
      }
    )
  }

  const active = queue === "reports" ? reports : suggestions
  const rows =
    queue === "reports"
      ? (reports.data?.rows ?? [])
      : (suggestions.data?.rows ?? [])
  const total = active.data?.total ?? 0
  const totalPages = active.data?.total_pages ?? 1
  const page = queue === "reports" ? reportPage : suggestionPage
  const setPage = queue === "reports" ? setReportPage : setSuggestionPage
  const start = total === 0 ? 0 : (page - 1) * 12 + 1
  const end = Math.min(page * 12, total)

  const queues: {
    value: Queue
    label: string
    count: number | undefined
    dot: string
    icon: typeof Flag
  }[] = [
    {
      value: "reports",
      label: "Listener Reports",
      count: reports.data?.total,
      dot: "bg-destructive",
      icon: Flag,
    },
    {
      value: "suggestions",
      label: "Song Suggestions",
      count: suggestions.data?.total,
      dot: "bg-emerald-500",
      icon: Lightbulb,
    },
  ]

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            Community Desk · Review Queue
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Community Moderation &amp; Submissions
          </h1>
          <p className="text-sm text-muted-foreground">
            Review listener reports and song suggestions before they reach the
            mobile app catalog.
          </p>
        </div>
      </div>

      {/* Segmented queue switcher */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-2 shadow-sm ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-md bg-muted p-1">
          {queues.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setQueue(item.value)}
              aria-pressed={queue === item.value}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                queue === item.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className={cn("size-1.5 rounded-full", item.dot)} />
              {item.label}
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.625rem] font-semibold tabular-nums">
                {item.count ?? "…"}
              </span>
            </button>
          ))}
        </div>
        <span className="px-2 text-xs text-muted-foreground">
          {total.toLocaleString()} items in this queue · oldest first
        </span>
      </div>

      {/* Queue cards */}
      {active.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-12 text-center shadow-sm ring-1 ring-foreground/10">
          <p className="text-sm text-muted-foreground">
            Could not load the queue — is the backend running on :8000?
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void active.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : active.isPending ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-card p-12 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-foreground/10">
          {queue === "reports"
            ? "No reports — the library is clean."
            : "No suggestions right now."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {queue === "reports"
            ? (rows as ReportRow[]).map((row) => (
                <ReportCard
                  key={row.id}
                  row={row}
                  onResolve={() =>
                    setPending({
                      type: "report",
                      id: row.id,
                      label: row.mp3_title ?? `Song #${row.song_id}`,
                    })
                  }
                />
              ))
            : (rows as SuggestionRow[]).map((row) => (
                <SuggestionCard
                  key={row.id}
                  row={row}
                  onDismiss={() =>
                    setPending({
                      type: "suggestion",
                      id: row.id,
                      label: row.song_title,
                    })
                  }
                />
              ))}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground">
            {start}–{end}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground">
            {total.toLocaleString()}
          </span>{" "}
          {queue === "reports" ? "reports" : "suggestions"}
        </p>
        <PaginationBar
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          disabled={active.isPending || active.isError}
        />
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={
          pending?.type === "report" ? "Resolve report?" : "Dismiss suggestion?"
        }
        description={`“${pending?.label ?? ""}” will be removed from the queue.`}
        confirmLabel={pending?.type === "report" ? "Resolve" : "Dismiss"}
        onConfirm={confirm}
        pending={remove.isPending}
      />
    </div>
  )
}

/** Initials for the submitter avatar. */
function initialsOf(name?: string | null, id?: number): string {
  const source = (name ?? "").trim()
  if (!source) return id ? String(id).slice(-2) : "?"
  return source
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

/** Submitter header shared by both card types. */
function SubmitterHeader({
  name,
  meta,
  idLabel,
  tag,
  tagClass,
  icon,
}: {
  name: string
  meta: string
  idLabel: string
  tag: string
  tagClass: string
  icon: typeof Flag
}) {
  const Icon = icon
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground ring-2 ring-primary/20">
          {initialsOf(name)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold" title={name}>
              {name}
            </span>
            <span
              className={cn(
                "flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.625rem] font-bold uppercase",
                tagClass
              )}
            >
              <Icon className="size-3" />
              {tag}
            </span>
          </div>
          <span className="block truncate text-xs text-muted-foreground">
            {meta}
          </span>
        </div>
      </div>
      <span className="shrink-0 font-mono text-[0.65rem] text-muted-foreground">
        {idLabel}
      </span>
    </div>
  )
}

/** One listener report: submitter, reported track, resolve/open actions. */
function ReportCard({
  row,
  onResolve,
}: {
  row: ReportRow
  onResolve: () => void
}) {
  const title = row.mp3_title ?? `Song #${row.song_id}`

  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      <div className="space-y-3">
        <SubmitterHeader
          name={row.user_name ?? `User #${row.user_id}`}
          meta={`Reported a track · listener #${row.user_id}`}
          idLabel={`REPORT #${row.id}`}
          tag="Reported"
          tagClass="bg-destructive/10 text-destructive"
          icon={Flag}
        />

        <div className="space-y-2 rounded-md bg-muted p-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-sm font-semibold tracking-tight" title={title}>
              {title}
            </h3>
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-destructive/10 text-destructive">
              <MessageSquareWarning className="size-3.5" />
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {row.report || "No reason provided."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <Link
          href={`/songs?search=${encodeURIComponent(title)}`}
          className="flex h-8 items-center gap-1 rounded-md bg-background px-2.5 text-xs font-medium shadow-sm ring-1 ring-foreground/10 transition-colors hover:text-primary"
          title="Open this track in the songs catalog"
        >
          Open in catalog
          <ArrowUpRight className="size-3.5" />
        </Link>
        <Button variant="destructive" size="sm" onClick={onResolve}>
          Resolve report
        </Button>
      </div>
    </div>
  )
}

/** One song suggestion: submitter, suggested track, dismiss/open actions. */
function SuggestionCard({
  row,
  onDismiss,
}: {
  row: SuggestionRow
  onDismiss: () => void
}) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      <div className="space-y-3">
        <SubmitterHeader
          name={row.user_name ?? `User #${row.user_id}`}
          meta={
            row.user_name && row.user_email
              ? `${row.user_email} · submitted a suggestion`
              : `Listener #${row.user_id} · submitted a suggestion`
          }
          idLabel={`SUGGESTION #${row.id}`}
          tag="Suggested"
          tagClass="bg-primary/10 text-primary"
          icon={Sparkles}
        />

        <div className="flex gap-3 rounded-md bg-muted p-3">
          {row.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.image}
              alt=""
              className="size-16 shrink-0 rounded-md bg-background object-cover shadow-sm"
            />
          ) : (
            <div className="flex size-16 shrink-0 items-center justify-center rounded-md bg-background text-primary shadow-sm">
              <Lightbulb className="size-6" />
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h3
              className="text-sm font-semibold tracking-tight"
              title={row.song_title}
            >
              {row.song_title}
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {row.message || "No message provided."}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <Link
          href={`/songs?search=${encodeURIComponent(row.song_title)}`}
          className="flex h-8 items-center gap-1 rounded-md bg-background px-2.5 text-xs font-medium shadow-sm ring-1 ring-foreground/10 transition-colors hover:text-primary"
          title="Open this track in the songs catalog"
        >
          Open in catalog
          <ArrowUpRight className="size-3.5" />
        </Link>
        <Button variant="outline" size="sm" onClick={onDismiss}>
          Dismiss suggestion
        </Button>
      </div>
    </div>
  )
}
