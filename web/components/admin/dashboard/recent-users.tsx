"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DashboardData } from "@/lib/types";

/** Newest listener accounts + pending-moderation jump cards. */
export function RecentUsers({
  users,
  moderation,
}: {
  users: DashboardData["recent_users"];
  moderation: DashboardData["moderation"];
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/community"
          className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
        >
          <div>
            <div className="text-sm text-muted-foreground">Song reports</div>
            <div className="text-2xl font-semibold tabular-nums">
              {moderation.reports}
            </div>
          </div>
          <Badge variant={moderation.reports > 0 ? "default" : "outline"}>
            {moderation.reports > 0 ? "Needs review" : "Clear"}
          </Badge>
        </Link>
        <Link
          href="/community"
          className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
        >
          <div>
            <div className="text-sm text-muted-foreground">Song suggestions</div>
            <div className="text-2xl font-semibold tabular-nums">
              {moderation.suggestions}
            </div>
          </div>
          <Badge variant={moderation.suggestions > 0 ? "default" : "outline"}>
            {moderation.suggestions > 0 ? "Needs review" : "Clear"}
          </Badge>
        </Link>
      </div>

      {users.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No listeners yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Listener</TableHead>
              <TableHead className="hidden sm:table-cell">Email</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">
                  {user.email}
                </TableCell>
                <TableCell>
                  <Badge variant={user.status === 1 ? "secondary" : "destructive"}>
                    {user.status === 1 ? "Active" : "Disabled"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <div className="text-right">
        <Button variant="outline" size="sm" render={<Link href="/users" />}>
          Manage all listeners
        </Button>
      </div>
    </div>
  );
}
