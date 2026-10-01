"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  EntityDeleteDialog,
  EntityEditSheet,
  type EntityFieldDef,
  type EntityRowLike,
} from "@/components/admin/entity-edit-sheet";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import { useRowStatus } from "@/lib/queries";

// The field/row contracts moved next to the shared Sheet editor; re-exported
// here so existing `@/components/admin/entity-crud-page` imports keep working.
export type { EntityFieldDef, EntityRowLike } from "@/components/admin/entity-edit-sheet";

interface EntityCrudPageProps<T extends EntityRowLike> {
  title: string;
  subtitle: string;
  /** Whitelisted table key accepted by the backend row_save/row_delete. */
  table: string;
  rows: T[] | undefined;
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Field holding the entity's display name (also searched). */
  nameKey: keyof T & string;
  fields: EntityFieldDef[];
  withStatus?: boolean;
  withImage?: boolean;
  /** Extra cell rendered under/next to the name. */
  renderMeta?: (row: T) => React.ReactNode;
  /** Opens the create sheet when the URL carries ?new=1. */
  autoOpenNew?: boolean;
  /** Server pagination + search (wired by the page via useEntityList). */
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (page: number) => void;
  search: string;
  onSearchChange: (search: string) => void;
}

/**
 * Generic list + Sheet editor for the simple entities
 * (categories, artists, albums, playlists, banners).
 * Rows/search/page all come from the server — the page owns that state.
 */
export function EntityCrudPage<T extends EntityRowLike>({
  title,
  subtitle,
  table,
  rows,
  isLoading,
  isError = false,
  onRetry,
  nameKey,
  fields,
  withStatus = false,
  withImage = false,
  renderMeta,
  autoOpenNew = false,
  page,
  totalPages,
  total,
  onPageChange,
  search,
  onSearchChange,
}: EntityCrudPageProps<T>) {
  const [editing, setEditing] = useState<T | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleting, setDeleting] = useState<T | null>(null);

  const statusMutation = useRowStatus();

  const list = rows ?? [];
  const count = total ?? list.length;

  useEffect(() => {
    if (autoOpenNew) {
      setEditing(null);
      setSheetOpen(true);
    }
  }, [autoOpenNew]);

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const openEdit = (row: T) => {
    setEditing(row);
    setSheetOpen(true);
  };

  const toggleStatus = (row: T) => {
    const next = (row.status ?? 1) === 1 ? 0 : 1;
    const name = String(row[nameKey] ?? "Item");
    statusMutation.mutate(
      { table, id: row.id, status: next },
      {
        onSuccess: () =>
          toast.success(
            `${name} is now ${next === 1 ? "visible" : "hidden"}`,
          ),
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : "Update failed"),
      },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {count > 0 || isLoading ? `${count.toLocaleString()} total` : subtitle}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${title.toLowerCase()}…`}
            className="h-10 w-full max-w-xs sm:w-64"
            aria-label={`Search ${title}`}
          />
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        {isError ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Could not load {title.toLowerCase()} — is the backend running on :8000?
            </p>
            {onRetry && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            )}
          </div>
        ) : isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {search
              ? "Nothing matches this search."
              : "Nothing here yet — use Add to create the first one."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{title.replace(/s$/, "")}</TableHead>
                {renderMeta && <TableHead className="hidden sm:table-cell">Details</TableHead>}
                {withStatus && <TableHead className="text-right">State</TableHead>}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {withImage && row.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.image}
                          alt=""
                          className="size-10 rounded-md bg-muted object-cover"
                        />
                      ) : null}
                      <span className="font-medium">{String(row[nameKey] ?? "")}</span>
                    </div>
                  </TableCell>
                  {renderMeta && (
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {renderMeta(row)}
                    </TableCell>
                  )}
                  {withStatus && (
                    <TableCell className="text-right">
                      <Badge
                        variant={(row.status ?? 1) === 1 ? "secondary" : "destructive"}
                        className="cursor-pointer"
                        onClick={() => toggleStatus(row)}
                      >
                        {(row.status ?? 1) === 1 ? "Visible" : "Hidden"}
                      </Badge>
                    </TableCell>
                  )}
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit"
                        onClick={() => openEdit(row)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete"
                        className="text-destructive"
                        onClick={() => setDeleting(row)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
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
        onPageChange={onPageChange}
        disabled={isLoading || isError}
      />

      <EntityEditSheet
        title={title}
        table={table}
        fields={fields}
        withImage={withImage}
        withStatus={withStatus}
        editing={editing}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />

      <EntityDeleteDialog
        row={deleting}
        nameKey={nameKey}
        table={table}
        onDone={() => setDeleting(null)}
      />
    </div>
  );
}
