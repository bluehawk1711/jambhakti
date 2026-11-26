"use client";

import { PaginationBar } from "@/components/admin/pagination-bar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePushHistory } from "@/lib/queries";
import { useUrlPage } from "@/lib/use-url-page";

/** Paged send log — every manual dispatch, newest first. */
export function PushHistory() {
  const [page, setPage] = useUrlPage();
  const history = usePushHistory({ page, per_page: 10 });
  const rows = history.data?.rows ?? [];
  const totalPages = history.data?.total_pages ?? 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send history</CardTitle>
        <CardDescription>
          {history.data
            ? `${history.data.total.toLocaleString()} send${history.data.total === 1 ? "" : "s"} recorded`
            : "Loading…"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {history.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nothing sent yet — your first push will show up here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sent</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead className="hidden md:table-cell">Audience</TableHead>
                  <TableHead className="hidden lg:table-cell">Message</TableHead>
                  <TableHead className="text-right">Recipients</TableHead>
                  <TableHead className="text-right">Failed</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {new Date(row.sent_at * 1000).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="secondary" className="capitalize">
                        {row.target_type === "all"
                          ? "All users"
                          : `${row.target_type}: ${row.target_label}`}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden max-w-64 lg:table-cell">
                      <span className="line-clamp-2 text-sm text-muted-foreground">
                        {row.message}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.recipients.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.failed > 0 ? row.failed.toLocaleString() : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={row.status === "sent" ? "secondary" : "destructive"}
                        title={row.error || undefined}
                      >
                        {row.status === "sent" ? "Sent" : "Failed"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <PaginationBar
          className="mt-4"
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          disabled={history.isPending}
        />
      </CardContent>
    </Card>
  );
}
