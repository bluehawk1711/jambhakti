"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ImageUpload } from "@/components/ui/image-upload"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SearchSelect } from "@/components/ui/search-select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { ApiError } from "@/lib/api"
import { useRowDelete, useRowSave } from "@/lib/queries"

export interface EntityFieldDef {
  name: string
  label: string
  /** `songs`/`artists` render a searchable id picker instead of a text input. */
  type?: "text" | "textarea" | "songs" | "artists"
  required?: boolean
  placeholder?: string
}

export interface EntityRowLike {
  id: number
  image?: string
  status?: number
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
} as const

/**
 * Create/edit Sheet for the simple entities (categories, artists, albums…).
 * Extracted from EntityCrudPage so the redesigns (card directory, stitch views)
 * share one form instead of duplicating it.
 *
 * The form state resets from `editing` whenever the sheet opens: `editing=null`
 * means "create".
 */
export function EntityEditSheet<T extends EntityRowLike>({
  title,
  table,
  fields,
  withImage = false,
  withStatus = false,
  editing,
  open,
  onOpenChange,
}: {
  title: string
  /** Whitelisted table key accepted by the backend row_save. */
  table: string
  fields: EntityFieldDef[]
  withImage?: boolean
  withStatus?: boolean
  editing: T | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [form, setForm] = useState<Record<string, string>>({})
  const [enabled, setEnabled] = useState(true)
  const [image, setImage] = useState<File | null>(null)
  const save = useRowSave()

  useEffect(() => {
    if (!open) return
    setForm(
      editing
        ? Object.fromEntries(
            fields.map((f) => [
              f.name,
              String(
                (editing as unknown as Record<string, unknown>)[f.name] ?? ""
              ),
            ])
          )
        : Object.fromEntries(fields.map((f) => [f.name, ""]))
    )
    setEnabled(editing ? (editing.status ?? 1) === 1 : true)
    setImage(null)
    // fields is a stable literal per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing])

  const renderField = (field: EntityFieldDef) => {
    if (field.type === "songs" || field.type === "artists") {
      const source = ID_FIELD_SOURCES[field.type]
      return (
        <SearchSelect
          action={source.action}
          multiple
          aria-label={field.label}
          value={form[field.name] ?? ""}
          onChange={(next) =>
            setForm((prev) => ({ ...prev, [field.name]: next }))
          }
          placeholder={field.placeholder ?? source.placeholder}
          searchPlaceholder={source.searchPlaceholder}
          emptyText={source.emptyText}
          rowToOption={(row) => ({
            id: Number(row.id),
            label: String(row[source.labelKey] ?? row.id),
          })}
        />
      )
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
      )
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
    )
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    for (const field of fields) {
      if (field.required && !form[field.name]?.trim()) {
        toast.error(`${field.label} is required`)
        return
      }
    }
    const payload: Record<string, string | number> = { ...form }
    if (withStatus) payload.status = enabled ? 1 : 0

    save.mutate(
      { table, id: editing?.id, fields: payload, image },
      {
        onSuccess: () => {
          toast.success(editing ? `${title} updated` : `${title} created`)
          onOpenChange(false)
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Save failed"
          ),
      }
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{editing ? `Edit ${title}` : `Add ${title}`}</SheetTitle>
          <SheetDescription>
            {editing ? "Update the details below." : "Create a new entry."}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-1 flex-col gap-4 p-4">
          {fields.map((field) => {
            const isIdPicker =
              field.type === "songs" || field.type === "artists"
            return (
              <div key={field.name} className="space-y-2">
                <Label
                  htmlFor={isIdPicker ? undefined : `entity-${field.name}`}
                >
                  {field.label}
                  {field.required ? " *" : ""}
                </Label>
                {renderField(field)}
              </div>
            )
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
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : editing ? "Save changes" : "Create"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

/** Delete confirmation for one entity row (row_save's counterpart). */
export function EntityDeleteDialog<T extends EntityRowLike>({
  row,
  nameKey,
  table,
  onDone,
}: {
  row: T | null
  nameKey: keyof T & string
  /** Whitelisted table key accepted by the backend row_delete. */
  table: string
  /** Called after a successful delete (and to dismiss, via open={row !== null}). */
  onDone: () => void
}) {
  const remove = useRowDelete()

  return (
    <ConfirmDialog
      open={row !== null}
      onOpenChange={(open) => !open && onDone()}
      title="Delete entry?"
      description={`“${row ? String(row[nameKey] ?? "") : ""}” will be removed permanently.`}
      onConfirm={() => {
        if (!row) return
        remove.mutate(
          { table, id: row.id },
          {
            onSuccess: () => {
              toast.success("Deleted")
              onDone()
            },
            onError: (error) =>
              toast.error(
                error instanceof ApiError ? error.message : "Delete failed"
              ),
          }
        )
      }}
      pending={remove.isPending}
    />
  )
}
