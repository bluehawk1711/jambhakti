"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { PaginationBar } from "@/components/admin/pagination-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchSelect } from "@/components/ui/search-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import { useRowDelete, useRowSave, useRowStatus } from "@/lib/queries";

export interface EntityFieldDef {
  name: string;
  label: string;
  /** `songs`/`artists` render a searchable id picker instead of a text input. */
  type?: "text" | "textarea" | "songs" | "artists";
  required?: boolean;
  placeholder?: string;
}

export interface EntityRowLike {
  id: number;
  image?: string;
  status?: number;
}

/** Server source per id-picker field type (?search= + ?ids= lookup). */
const ID_FIELD_SOURCES = {
  songs: {
    action: "list_songs",
    labelKey: "mp3_title",
    placeholder: "Search songs by title…",
    searchPlaceholder: "Type a song title…",
    emptyText: "No songs found",
  },
  artists: {
    action: "list_artists",
    labelKey: "artist_name",
    placeholder: "Search artists…",
    searchPlaceholder: "Type an artist name…",
    emptyText: "No artists found",
  },
} as const;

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
  const [form, setForm] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [image, setImage] = useState<File | null>(null);

  const save = useRowSave();
  const remove = useRowDelete();
  const statusMutation = useRowStatus();

  const list = rows ?? [];
  const count = total ?? list.length;

  useEffect(() => {
    if (autoOpenNew) {
      setEditing(null);
      setForm(Object.fromEntries(fields.map((f) => [f.name, ""])));
      setEnabled(true);
      setImage(null);
      setSheetOpen(true);
    }
    // fields is a stable literal per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNew]);

  const openCreate = () => {
    setEditing(null);
    setForm(Object.fromEntries(fields.map((f) => [f.name, ""])));
    setEnabled(true);
    setImage(null);
    setSheetOpen(true);
  };

  const openEdit = (row: T) => {
    setEditing(row);
    const source = row as unknown as Record<string, unknown>;
    setForm(
      Object.fromEntries(fields.map((f) => [f.name, String(source[f.name] ?? "")])),
    );
    setEnabled((row.status ?? 1) === 1);
    setImage(null);
    setSheetOpen(true);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    for (const field of fields) {
      if (field.required && !form[field.name]?.trim()) {
        toast.error(`${field.label} is required`);
        return;
      }
    }
    const payload: Record<string, string | number> = { ...form };
    if (withStatus) payload.status = enabled ? 1 : 0;

    save.mutate(
      { table, id: editing?.id, fields: payload, image },
      {
        onSuccess: () => {
          toast.success(editing ? `${title} updated` : `${title} created`);
          setSheetOpen(false);
        },
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : "Save failed"),
      },
    );
  };

  const toggleStatus = (row: T) => {
    const next = (row.status ?? 1) === 1 ? 0 : 1;
    statusMutation.mutate(
      { table, id: row.id, status: next },
      {
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : "Update failed"),
      },
    );
  };

  const confirmDelete = () => {
    if (!deleting) return;
    remove.mutate(
      { table, id: deleting.id },
      {
        onSuccess: () => {
          toast.success("Deleted");
          setDeleting(null);
        },
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : "Delete failed"),
      },
    );
  };

  const renderField = (field: EntityFieldDef) => {
    if (field.type === "songs" || field.type === "artists") {
      const source = ID_FIELD_SOURCES[field.type];
      return (
        <SearchSelect
          action={source.action}
          multiple
          aria-label={field.label}
          value={form[field.name] ?? ""}
          onChange={(next) => setForm((prev) => ({ ...prev, [field.name]: next }))}
          placeholder={field.placeholder ?? source.placeholder}
          searchPlaceholder={source.searchPlaceholder}
          emptyText={source.emptyText}
          rowToOption={(row) => ({
            id: Number(row.id),
            label: String(row[source.labelKey] ?? row.id),
          })}
        />
      );
    }
    if (field.type === "textarea") {
      return (
        <Textarea
          id={`entity-${field.name}`}
          rows={3}
          value={form[field.name] ?? ""}
          placeholder={field.placeholder}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, [field.name]: e.target.value }))
          }
        />
      );
    }
    return (
      <Input
        id={`entity-${field.name}`}
        value={form[field.name] ?? ""}
        placeholder={field.placeholder}
        onChange={(e) =>
          setForm((prev) => ({ ...prev, [field.name]: e.target.value }))
        }
      />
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

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{editing ? `Edit ${title}` : `Add ${title}`}</SheetTitle>
            <SheetDescription>
              {editing ? "Update the details below." : "Create a new entry."}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={submit} className="flex flex-1 flex-col gap-4 p-4">
            {fields.map((field) => {
              const isIdPicker = field.type === "songs" || field.type === "artists";
              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor={isIdPicker ? undefined : `entity-${field.name}`}>
                    {field.label}
                    {field.required ? " *" : ""}
                  </Label>
                  {renderField(field)}
                </div>
              );
            })}

            {withImage && (
              <div className="space-y-2">
                <Label>Image</Label>
                <ImageUpload
                  file={image}
                  onChange={setImage}
                  existingUrl={editing?.image || undefined}
                  hint="PNG or JPG — square-ish works best"
                />
              </div>
            )}

            {withStatus && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={enabled}
                  onCheckedChange={(checked) => setEnabled(checked === true)}
                />
                Visible in the app
              </label>
            )}

            <SheetFooter className="mt-auto gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : editing ? "Save changes" : "Create"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete entry?"
        description={`“${deleting ? String(deleting[nameKey] ?? "") : ""}” will be removed permanently.`}
        onConfirm={confirmDelete}
        pending={remove.isPending}
      />
    </div>
  );
}
