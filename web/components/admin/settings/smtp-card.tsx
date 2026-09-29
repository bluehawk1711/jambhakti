"use client";

import { Mail } from "lucide-react";

import { FieldControl } from "@/components/admin/settings/settings-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SmtpSettings } from "@/lib/types";
import { SECURE_OPTIONS, type SettingsField } from "./sections";

const SERVER_FIELDS: SettingsField[] = [
  { name: "smtp_host", label: "Host", placeholder: "smtp.example.com" },
  { name: "smtp_email", label: "Username / email" },
  { name: "smtp_password", label: "Password", type: "password", placeholder: "••••••••" },
  { name: "smtp_secure", label: "Encryption", type: "select", options: SECURE_OPTIONS },
  { name: "port_no", label: "Port", placeholder: "587" },
];

const GMAIL_FIELDS: SettingsField[] = [
  { name: "smtp_ghost", label: "Gmail host", placeholder: "smtp.gmail.com" },
  { name: "smtp_gemail", label: "Gmail address" },
  { name: "smtp_gpassword", label: "App password", type: "password", placeholder: "••••••••" },
  { name: "smtp_gsecure", label: "Encryption", type: "select", options: SECURE_OPTIONS },
  { name: "gport_no", label: "Port", placeholder: "587" },
];

const TYPE_FIELD: SettingsField = {
  name: "smtp_type",
  label: "SMTP provider",
  type: "select",
  options: [
    { value: "server", label: "Custom SMTP server" },
    { value: "gmail", label: "Gmail" },
  ],
};

interface SmtpCardProps {
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  onSave: () => void;
  saving: boolean;
  /** Masked SMTP row from GET settings (preview + configured flag). */
  smtp: SmtpSettings | undefined;
  testTo: string;
  onTestToChange: (value: string) => void;
  onSendTest: () => void;
  testing: boolean;
}

/** SMTP settings — provider toggle, masked password hints, live test send. */
export function SmtpCard({
  values,
  onChange,
  onSave,
  saving,
  smtp,
  testTo,
  onTestToChange,
  onSendTest,
  testing,
}: SmtpCardProps) {
  const isGmail = values.smtp_type === "gmail";
  const fields = isGmail ? GMAIL_FIELDS : SERVER_FIELDS;
  const configured = smtp?.configured ?? false;
  const passwordSet = isGmail ? (smtp?.smtp_gpassword_set ?? false) : (smtp?.smtp_password_set ?? false);
  const passwordPreview = isGmail ? smtp?.smtp_gpassword_preview : smtp?.smtp_password_preview;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Email (SMTP)</CardTitle>
            <CardDescription>
              Used for admin alerts — test the config before relying on it
            </CardDescription>
          </div>
          <Button size="sm" onClick={onSave} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="settings-smtp-smtp_type">{TYPE_FIELD.label}</Label>
            <FieldControl
              field={TYPE_FIELD}
              id="settings-smtp-smtp_type"
              value={values.smtp_type ?? "server"}
              onChange={(next) => onChange("smtp_type", next)}
            />
          </div>

          {fields.map((field) => {
            const id = `settings-smtp-${field.name}`;
            return (
              <div key={field.name} className="space-y-2">
                <Label htmlFor={id}>{field.label}</Label>
                <FieldControl
                  field={field}
                  id={id}
                  value={values[field.name] ?? ""}
                  onChange={(next) => onChange(field.name, next)}
                />
                {field.type === "password" && passwordSet && passwordPreview && (
                  <p className="text-xs text-muted-foreground">
                    Stored: {passwordPreview} — leave blank to keep it
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <div className="min-w-56 flex-1 space-y-2">
            <Label htmlFor="settings-smtp-test-to">Send a test email to</Label>
            <Input
              id="settings-smtp-test-to"
              type="email"
              inputMode="email"
              placeholder="you@example.com (defaults to the account above)"
              value={testTo}
              onChange={(e) => onTestToChange(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            onClick={onSendTest}
            disabled={!configured || testing}
            title={configured ? undefined : "Save a working configuration first"}
          >
            <Mail className="size-4" />
            {testing ? "Sending…" : "Send test"}
          </Button>
        </div>
        {!configured && (
          <p className="text-xs text-muted-foreground">
            SMTP isn&apos;t configured yet — fill in the fields above and save first.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
