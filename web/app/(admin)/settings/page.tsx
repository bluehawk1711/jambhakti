"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { PushSettingsCard } from "@/components/admin/push/settings-card"
import { SecurityCard } from "@/components/admin/settings/security-card"
import { SettingsCard } from "@/components/admin/settings/settings-card"
import { SETTINGS_SECTIONS } from "@/components/admin/settings/sections"
import { SmtpCard } from "@/components/admin/settings/smtp-card"
import { Button } from "@/components/ui/button"
import { ImageUpload } from "@/components/ui/image-upload"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { withBrandRevision } from "@/components/brand-mark"
import { ApiError } from "@/lib/api"
import { useSaveSettings, useSettings, useSmtpTest } from "@/lib/queries"
import type {
  SettingsSection,
  SettingsPayload,
  SmtpSettings,
} from "@/lib/types"

/** SMTP edits start blank — blank passwords keep whatever is stored. */
function smtpDraft(smtp: SmtpSettings | undefined): SettingsSection {
  if (!smtp) return {}
  return {
    smtp_type: smtp.smtp_type || "server",
    smtp_host: smtp.smtp_host ?? "",
    smtp_email: smtp.smtp_email ?? "",
    smtp_password: "",
    smtp_secure: smtp.smtp_secure ?? "",
    port_no: smtp.port_no ?? "",
    smtp_ghost: smtp.smtp_ghost ?? "",
    smtp_gemail: smtp.smtp_gemail ?? "",
    smtp_gpassword: "",
    smtp_gsecure: smtp.smtp_gsecure ?? "",
    gport_no: smtp.gport_no ?? "",
  }
}

type Drafts = Record<string, SettingsSection>

function buildDrafts(data: SettingsPayload): Drafts {
  return {
    app: { ...data.app },
    download: { ...data.download },
    admob: { ...data.admob },
    api: { ...data.api },
    privacy: { ...data.privacy },
    update: { ...data.update },
    smtp: smtpDraft(data.smtp),
  }
}

export default function SettingsPage() {
  const settings = useSettings()
  const save = useSaveSettings()
  const smtpTest = useSmtpTest()

  const [drafts, setDrafts] = useState<Drafts>({})
  const [logo, setLogo] = useState<File | null>(null)
  const [testTo, setTestTo] = useState("")
  const hydrated = useRef(false)

  // Seed editable drafts once — later refetches must not clobber typing.
  useEffect(() => {
    if (!settings.data || hydrated.current) return
    hydrated.current = true
    setDrafts(buildDrafts(settings.data))
  }, [settings.data])

  const patch = (section: string) => (name: string, value: string) =>
    setDrafts((prev) => ({
      ...prev,
      [section]: { ...prev[section], [name]: value },
    }))

  const sectionTitle = (key: string) =>
    SETTINGS_SECTIONS.find((s) => s.key === key)?.title ?? key

  const handleSave = (section: string) => {
    const fields = drafts[section]
    if (!fields) return
    save.mutate(
      { section, fields, logo: section === "app" ? logo : null },
      {
        onSuccess: () => {
          toast.success(`${sectionTitle(section)} updated`)
          if (section === "app") setLogo(null)
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Save failed"
          ),
      }
    )
  }

  const handleTest = () => {
    smtpTest.mutate(
      { to: testTo.trim() || undefined },
      {
        onSuccess: (result) => toast.success(`Test email sent to ${result.to}`),
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Test failed"
          ),
      }
    )
  }

  if (settings.isPending) {
    return (
      <div className="max-w-4xl space-y-4">
        <Skeleton className="h-8 w-40" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-48 w-full" />
        ))}
      </div>
    )
  }

  if (settings.isError || !settings.data) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <p className="text-sm text-muted-foreground">
          Could not load settings.
        </p>
        <Button variant="outline" onClick={() => void settings.refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] text-primary uppercase">
          Configuration
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          {settings.data.meta.package_name
            ? `${settings.data.meta.package_name} · `
            : ""}
          Saved per section — each card has its own Save
        </p>
      </div>

      {SETTINGS_SECTIONS.map((section) => (
        <SettingsCard
          key={section.key}
          section={section}
          values={drafts[section.key] ?? {}}
          onChange={patch(section.key)}
          onSave={() => handleSave(section.key)}
          saving={save.isPending}
          extra={
            section.key === "app" ? (
              <div className="space-y-2 border-t border-border pt-4">
                <Label>App logo</Label>
                <ImageUpload
                  file={logo}
                  onChange={setLogo}
                  existingUrl={
                    drafts.app?.app_logo_url
                      ? withBrandRevision(drafts.app.app_logo_url)
                      : undefined
                  }
                  hint="PNG or JPG — shown as the app icon"
                />
              </div>
            ) : section.key === "privacy" && settings.data.meta.privacy_url ? (
              <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                Public page:{" "}
                <a
                  href={settings.data.meta.privacy_url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-foreground"
                >
                  {settings.data.meta.privacy_url}
                </a>
              </p>
            ) : undefined
          }
        />
      ))}

      <SecurityCard />

      <PushSettingsCard />

      <SmtpCard
        values={drafts.smtp ?? {}}
        onChange={patch("smtp")}
        onSave={() => handleSave("smtp")}
        saving={save.isPending}
        smtp={settings.data.smtp}
        testTo={testTo}
        onTestToChange={setTestTo}
        onSendTest={handleTest}
        testing={smtpTest.isPending}
      />
    </div>
  )
}
