"use client"

import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { Mail, Phone, Search, ShieldCheck, UserRound } from "lucide-react"
import { toast } from "sonner"

import { PaginationBar } from "@/components/admin/pagination-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ApiError } from "@/lib/api"
import { useUserStatus, useUsers } from "@/lib/queries"
import type { UserRow } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useResetPageOnFilterChange, useUrlPage } from "@/lib/use-url-page"

type StatusTab = "" | "1" | "0"

/**
 * "Users & Listeners Directory" — the stitch_ui card view of the audience list
 * (avatar cards with account details and an access toggle, no KPI stat cards).
 *
 * Shares the `[users, …]` cache key with the classic table view, so switching
 * designs never refetches.
 */
export function UsersDirectory() {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<StatusTab>("")
  const [page, setPage] = useUrlPage()
  const deferredSearch = useDeferredValue(search)

  // Deep link: /users?search=… (from the global search modal).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initial = params.get("search")
    if (initial) setSearch(initial)
  }, [])

  const statusParam: number | undefined =
    status === "" ? undefined : Number(status)
  useResetPageOnFilterChange(setPage, [deferredSearch, statusParam])

  const query = useMemo(
    () => ({
      page,
      per_page: 20,
      search: deferredSearch.trim(),
      status: statusParam,
    }),
    [page, deferredSearch, statusParam]
  )
  const users = useUsers(query)
  // Total-only queries that feed the status chips.
  const activeCount = useUsers({ page: 1, per_page: 1, status: 1 })
  const hiddenCount = useUsers({ page: 1, per_page: 1, status: 0 })
  const statusMutation = useUserStatus()

  const rows = users.data?.rows ?? []
  const total = users.data?.total ?? 0
  const totalPages = users.data?.total_pages ?? 1
  const start = total === 0 ? 0 : (page - 1) * 20 + 1
  const end = Math.min(page * 20, total)

  const toggle = (user: UserRow) => {
    statusMutation.mutate(
      { id: user.id, status: user.status === 1 ? 0 : 1 },
      {
        onSuccess: () => toast.success("Listener updated"),
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Update failed"
          ),
      }
    )
  }

  const tabs: {
    value: StatusTab
    label: string
    count: number | undefined
    dot?: string
  }[] = [
    { value: "", label: "All", count: total },
    {
      value: "1",
      label: "Active",
      count: activeCount.data?.total,
      dot: "bg-emerald-500",
    },
    {
      value: "0",
      label: "Disabled",
      count: hiddenCount.data?.total,
      dot: "bg-slate-400",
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
            Engagement · Registered Audience
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Users &amp; Listeners Directory
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage {total.toLocaleString()} registered listeners, account types
            and app access across the congregation.
          </p>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search listeners by name or email…"
            className="h-10 pl-9"
            aria-label="Search listeners"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setStatus(tab.value)
                setPage(1)
              }}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
                status === tab.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.dot && (
                <span className={cn("size-1.5 rounded-full", tab.dot)} />
              )}
              {tab.label}
              {tab.count !== undefined && (
                <span className="tabular-nums">
                  ({tab.count.toLocaleString()})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Card grid */}
      {users.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-12 text-center shadow-sm ring-1 ring-foreground/10">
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-card p-12 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-foreground/10">
          {deferredSearch
            ? "Nothing matches this search."
            : "No listeners match this filter."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((user) => (
            <ListenerCard
              key={user.id}
              user={user}
              onToggle={() => toggle(user)}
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
          listeners
        </p>
        <PaginationBar
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          disabled={users.isPending || users.isError}
        />
      </div>
    </div>
  )
}

/** One listener card: avatar, account details, access toggle. */
function ListenerCard({
  user,
  onToggle,
}: {
  user: UserRow
  onToggle: () => void
}) {
  const active = user.status === 1
  const initials = (user.name || "?")
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()
  const joined = user.registered_on
    ? new Date(user.registered_on * 1000).toLocaleDateString()
    : "—"

  return (
    <div className="group flex flex-col justify-between rounded-lg bg-card p-4 shadow-sm ring-1 ring-foreground/10 transition-all hover:shadow-md">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="relative shrink-0">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary ring-2 ring-primary/30">
              {initials}
            </div>
            <span
              className={cn(
                "absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full ring-2 ring-card",
                active ? "bg-emerald-500" : "bg-slate-400"
              )}
              title={active ? "Active" : "Disabled"}
            />
          </div>
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-[0.625rem] font-bold uppercase",
              active
                ? "bg-emerald-950/80 text-emerald-300"
                : "bg-muted text-muted-foreground"
            )}
          >
            {active ? "Active" : "Disabled"}
          </span>
        </div>

        <div>
          <h2
            className="truncate text-base font-semibold tracking-tight transition-colors group-hover:text-primary"
            title={user.name}
          >
            {user.name}
          </h2>
          <p
            className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground"
            title={user.email}
          >
            <Mail className="size-3.5 shrink-0" />
            <span className="truncate">{user.email}</span>
          </p>
        </div>

        {/* Account details */}
        <div className="space-y-1.5 rounded-md bg-muted p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <UserRound className="size-3.5" />
              Account type
            </span>
            <span className="font-medium">{user.user_type || "Normal"}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              Joined
            </span>
            <span className="font-medium tabular-nums">{joined}</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Phone className="size-3.5" />
              Phone
            </span>
            <span className="max-w-32 truncate font-medium">
              {user.phone || "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: access toggle */}
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
        <span className="text-xs text-muted-foreground">
          App Access · #{user.id}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label={`Toggle app access for ${user.name}`}
          onClick={onToggle}
          className={cn(
            "relative h-5 w-9 rounded-full transition-colors",
            active ? "bg-primary" : "bg-muted-foreground/30"
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
              active && "translate-x-4"
            )}
          />
        </button>
      </div>
    </div>
  )
}
