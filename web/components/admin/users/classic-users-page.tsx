"use client"

import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { PaginationBar } from "@/components/admin/pagination-bar"
import AnimatedTags from "@/components/ui/smoothui/animated-tags"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ApiError } from "@/lib/api"
import { useUserStatus, useUsers } from "@/lib/queries"
import { useResetPageOnFilterChange, useUrlPage } from "@/lib/use-url-page"

const STATUS_TAGS = ["Active", "Hidden"]
const PAGE_SIZE = 12

/** Original listeners table — kept one click away via the page's ViewSwitch. */
export function ClassicUsersPage() {
  const [search, setSearch] = useState("")
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [page, setPage] = useUrlPage()
  const deferredSearch = useDeferredValue(search)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initial = params.get("search")
    if (initial) setSearch(initial)
  }, [])

  // Tags → server status filter: both/neither = all, otherwise single status.
  const status: number | undefined = useMemo(() => {
    const active = selectedTags.includes("Active")
    const hidden = selectedTags.includes("Hidden")
    if (active && !hidden) return 1
    if (hidden && !active) return 0
    return undefined
  }, [selectedTags])

  useResetPageOnFilterChange(setPage, [deferredSearch, status])

  const statusMutation = useUserStatus()
  const query = useMemo(
    () => ({
      page,
      per_page: PAGE_SIZE,
      search: deferredSearch.trim(),
      status,
    }),
    [page, deferredSearch, status]
  )
  const users = useUsers(query)

  const rows = users.data?.rows ?? []
  const totalPages = users.data?.total_pages ?? 1

  const toggle = (id: number, current: number) => {
    statusMutation.mutate(
      { id, status: current === 1 ? 0 : 1 },
      {
        onSuccess: () => toast.success("Listener updated"),
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Update failed"
          ),
      }
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Listeners</h1>
          <p className="text-sm text-muted-foreground">
            {users.data
              ? `${users.data.total.toLocaleString()} accounts`
              : users.isError
                ? "Could not load listeners"
                : "Loading…"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AnimatedTags
            label="Filter by state"
            initialTags={STATUS_TAGS}
            selectedTags={selectedTags}
            onChange={setSelectedTags}
            className="w-full max-w-[300px] p-0"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email…"
            className="h-10 w-full max-w-xs"
            aria-label="Search listeners"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        {users.isError ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Could not load listeners — is the backend running on :8000?
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void users.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : users.isPending ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No listeners match this filter.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Listener</TableHead>
                <TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead className="hidden sm:table-cell">Type</TableHead>
                <TableHead className="text-right">State</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {user.email}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {user.registered_on
                      ? new Date(user.registered_on * 1000).toLocaleDateString()
                      : "—"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="outline">
                      {user.user_type || "Normal"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={user.status === 1 ? "secondary" : "destructive"}
                      className="cursor-pointer"
                      onClick={() => toggle(user.id, user.status)}
                    >
                      {user.status === 1 ? "Active" : "Disabled"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <PaginationBar
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        disabled={users.isPending || users.isError}
      />
    </div>
  )
}
