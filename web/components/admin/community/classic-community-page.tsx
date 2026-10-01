"use client"

import { useState } from "react"
import { Check, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { PaginationBar } from "@/components/admin/pagination-bar"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/motion/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiError } from "@/lib/api"
import { useModerationDelete, useReports, useSuggestions } from "@/lib/queries"
import type { ReportRow, SuggestionRow } from "@/lib/types"
import { useUrlPage } from "@/lib/use-url-page"

type PendingDelete = {
  type: "report" | "suggestion"
  id: number
  label: string
} | null

/** Original tabbed moderation list — kept one click away via the ViewSwitch. */
export function ClassicCommunityPage() {
  // One URL param per queue so both tabs keep independent deep links.
  const [reportPage, setReportPage] = useUrlPage()
  const [suggestionPage, setSuggestionPage] = useUrlPage("spage")
  const reports = useReports({ page: reportPage, per_page: 20 })
  const suggestions = useSuggestions({ page: suggestionPage, per_page: 20 })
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

  const reportRows = reports.data?.rows ?? []
  const suggestionRows = suggestions.data?.rows ?? []

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Community</h1>
        <p className="text-sm text-muted-foreground">
          Listener reports and song suggestions waiting for review
        </p>
      </div>

      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">
            Reports{" "}
            <Badge
              variant={reportRows.length ? "destructive" : "secondary"}
              className="ml-2"
            >
              {reports.data?.total ?? "…"}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="suggestions">
            Suggestions{" "}
            <Badge variant="secondary" className="ml-2">
              {suggestions.data?.total ?? "…"}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reports">
          <Card>
            <CardContent>
              {reports.isError ? (
                <ErrorState onRetry={() => void reports.refetch()} />
              ) : reports.isPending ? (
                <Skeleton className="h-40 w-full" />
              ) : reportRows.length === 0 ? (
                <EmptyState message="No reports — the library is clean." />
              ) : (
                <ul className="divide-y divide-border">
                  {reportRows.map((row: ReportRow) => (
                    <Row
                      key={row.id}
                      title={row.mp3_title ?? `Song #${row.song_id}`}
                      meta={[
                        row.user_name ?? `User #${row.user_id}`,
                        row.report,
                      ]}
                      tag="Reported"
                      onDelete={() =>
                        setPending({
                          type: "report",
                          id: row.id,
                          label: row.mp3_title ?? `Song #${row.song_id}`,
                        })
                      }
                    />
                  ))}
                </ul>
              )}
              <PaginationBar
                className="mt-4"
                page={reportPage}
                totalPages={reports.data?.total_pages ?? 1}
                onPageChange={setReportPage}
                disabled={reports.isPending || reports.isError}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suggestions">
          <Card>
            <CardContent>
              {suggestions.isError ? (
                <ErrorState onRetry={() => void suggestions.refetch()} />
              ) : suggestions.isPending ? (
                <Skeleton className="h-40 w-full" />
              ) : suggestionRows.length === 0 ? (
                <EmptyState message="No suggestions right now." />
              ) : (
                <ul className="divide-y divide-border">
                  {suggestionRows.map((row: SuggestionRow) => (
                    <Row
                      key={row.id}
                      title={row.song_title}
                      meta={[
                        row.user_name
                          ? `${row.user_name} · ${row.user_email ?? ""}`
                          : "",
                        row.message ?? "",
                      ]}
                      tag="Suggested"
                      thumbnail={row.image || undefined}
                      onDelete={() =>
                        setPending({
                          type: "suggestion",
                          id: row.id,
                          label: row.song_title,
                        })
                      }
                    />
                  ))}
                </ul>
              )}
              <PaginationBar
                className="mt-4"
                page={suggestionPage}
                totalPages={suggestions.data?.total_pages ?? 1}
                onPageChange={setSuggestionPage}
                disabled={suggestions.isPending || suggestions.isError}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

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

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Check className="size-5" />
      </span>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="text-sm text-muted-foreground">
        Could not load — is the backend running on :8000?
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}

function Row({
  title,
  meta,
  tag,
  thumbnail,
  onDelete,
}: {
  title: string
  meta: (string | null)[]
  tag: string
  thumbnail?: string
  onDelete: () => void
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      {thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbnail}
          alt=""
          className="size-10 rounded-md object-cover"
        />
      ) : (
        <div className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-xs text-primary">
          ♪
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="line-clamp-1 font-medium">{title}</span>
          <Badge variant="outline">{tag}</Badge>
        </div>
        <p className="line-clamp-1 text-xs text-muted-foreground">
          {meta.filter(Boolean).join(" — ")}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Remove"
        onClick={onDelete}
      >
        <Trash2 className="size-4" />
      </Button>
    </li>
  )
}
