"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/lib/queries";

/** Category breakdown (name, status, song count) for the Content tab. */
export function ContentBreakdown() {
  const { data, isPending } = useCategories();

  if (isPending) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }

  const rows = data?.rows ?? [];

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Songs</TableHead>
          <TableHead className="text-right">State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((category) => (
          <TableRow key={category.id}>
            <TableCell>
              <div className="flex items-center gap-3">
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.image}
                    alt=""
                    className="size-8 rounded-md object-cover"
                  />
                ) : (
                  <div className="size-8 rounded-md bg-primary/10" />
                )}
                <span className="font-medium">{category.category_name}</span>
              </div>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {category.song_count}
            </TableCell>
            <TableCell className="text-right">
              <Badge variant={category.status === 1 ? "secondary" : "destructive"}>
                {category.status === 1 ? "Visible" : "Hidden"}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
