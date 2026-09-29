"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { SettingsField, SettingsSectionDef } from "./sections";

interface FieldControlProps {
  field: SettingsField;
  id: string;
  value: string;
  onChange: (value: string) => void;
}

/** One settings input by type; bools store legacy "true"/"false" strings. */
export function FieldControl({ field, id, value, onChange }: FieldControlProps) {
  const type = field.type ?? "text";

  if (type === "bool") {
    return (
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
        <Checkbox
          id={id}
          checked={value === "true"}
          onCheckedChange={(checked) => onChange(checked === true ? "true" : "false")}
        />
        {field.label}
      </label>
    );
  }

  if (type === "textarea") {
    return (
      <Textarea
        id={id}
        rows={field.rows ?? 3}
        value={value}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (type === "select") {
    return (
      <Select value={value} onValueChange={(next) => onChange(next ?? "")}>
        <SelectTrigger id={id} className="w-full" aria-label={field.label}>
          <SelectValue placeholder="Select…" />
        </SelectTrigger>
        <SelectContent>
          {(field.options ?? []).map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Input
      id={id}
      type={type === "number" ? "number" : type === "password" ? "password" : "text"}
      inputMode={type === "number" ? "numeric" : undefined}
      autoComplete={type === "password" ? "new-password" : undefined}
      value={value}
      placeholder={field.placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

interface SettingsCardProps {
  section: SettingsSectionDef;
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  onSave: () => void;
  saving: boolean;
  /** Extra controls under the fields (e.g. the app logo picker). */
  extra?: React.ReactNode;
}

/** Card shell + field grid for one settings section, with a Save action. */
export function SettingsCard({
  section,
  values,
  onChange,
  onSave,
  saving,
  extra,
}: SettingsCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{section.title}</CardTitle>
            <CardDescription>{section.description}</CardDescription>
          </div>
          <Button size="sm" onClick={onSave} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {section.fields.map((field) => {
            const id = `settings-${section.key}-${field.name}`;
            const isBool = field.type === "bool";
            return (
              <div
                key={field.name}
                className={cn("space-y-2", (field.full || isBool) && "sm:col-span-2")}
              >
                {isBool ? (
                  <FieldControl
                    field={field}
                    id={id}
                    value={values[field.name] ?? ""}
                    onChange={(next) => onChange(field.name, next)}
                  />
                ) : (
                  <>
                    <Label htmlFor={id}>{field.label}</Label>
                    <FieldControl
                      field={field}
                      id={id}
                      value={values[field.name] ?? ""}
                      onChange={(next) => onChange(field.name, next)}
                    />
                  </>
                )}
                {field.hint && (
                  <p className="text-xs text-muted-foreground">{field.hint}</p>
                )}
              </div>
            );
          })}
        </div>
        {extra}
      </CardContent>
    </Card>
  );
}
