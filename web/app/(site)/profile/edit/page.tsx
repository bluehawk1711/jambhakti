"use client";

/**
 * Edit Profile — mirror of mobile/app/(tabs)/profile/edit.tsx: name, email,
 * phone + optional new password (empty keeps the old one per backend
 * user_profile_update). On success the persisted session is updated too, so
 * the topbar chip and profile card reflect the new name immediately.
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SiteApiError } from "@/lib/site/api";
import { useTranslation } from "@/lib/site/i18n";
import { useSiteProfileUpdate } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfilePage() {
  const user = useSiteUser((s) => s.user);
  const hydrated = useSiteUser((s) => s.hydrated);
  const openAuth = useSiteUi((s) => s.openAuth);

  if (hydrated && !user) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-dashed border-hairline bg-elevated p-10 text-center">
        <h1 className="text-xl font-bold tracking-tight">Sign in first</h1>
        <p className="text-sm text-subtle">
          Your profile is tied to your account — sign in to edit it.
        </p>
        <Button className="mx-auto" onClick={() => openAuth()}>
          Sign in
        </Button>
      </div>
    );
  }

  // Key on userId: the form mounts (and prefills from state) only once the
  // session exists — no effect needed to copy user → field values.
  if (!user) return null;
  return <EditProfileForm key={user.userId} user={user} />;
}

function EditProfileForm({ user }: { user: { userId: number; name: string; email: string } }) {
  const router = useRouter();
  const { t } = useTranslation();
  const signIn = useSiteUser((s) => s.signIn);
  const update = useSiteProfileUpdate();

  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);

  const nameError =
    touched && name.trim().length === 0 ? t("validation.required") : undefined;
  const emailError =
    touched && !EMAIL_RE.test(email.trim())
      ? t("validation.email")
      : undefined;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length === 0 || !EMAIL_RE.test(email.trim())) return;
    if (!user) return;

    update.mutate(
      {
        userId: user.userId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
      },
      {
        onSuccess: () => {
          // Keep the persisted session in step with the server row.
          signIn({
            userId: user.userId,
            name: name.trim(),
            email: email.trim(),
          });
          setPassword("");
          setTouched(false);
          toast.success(t("edit.saved"), {
            description: t("edit.savedSub"),
          });
          router.push("/profile");
        },
        onError: (error) => {
          toast.error(t("edit.failed"), {
            description:
              error instanceof SiteApiError
                ? error.message
                : t("edit.errorSub"),
          });
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 pb-6">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-subtle uppercase">
          {t("profile.eyebrow")}
        </p>
        <h1 className="text-2xl font-bold tracking-tight">{t("edit.title")}</h1>
        <p className="text-sm text-subtle">{t("edit.subtitle")}</p>
      </header>

      <form
        className="flex flex-col gap-4 rounded-2xl border border-hairline bg-elevated p-5 sm:p-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <FieldGroup>
          <Field data-invalid={nameError ? true : undefined}>
            <FieldLabel htmlFor="edit-name">{t("edit.name")}</FieldLabel>
            <Input
              id="edit-name"
              autoComplete="name"
              placeholder={t("edit.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameError ? true : undefined}
            />
            {nameError && <FieldDescription>{nameError}</FieldDescription>}
          </Field>

          <Field data-invalid={emailError ? true : undefined}>
            <FieldLabel htmlFor="edit-email">{t("edit.email")}</FieldLabel>
            <Input
              id="edit-email"
              type="email"
              autoComplete="email"
              placeholder={t("edit.emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={emailError ? true : undefined}
            />
            {emailError && <FieldDescription>{emailError}</FieldDescription>}
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-phone">{t("edit.phone")}</FieldLabel>
            <Input
              id="edit-phone"
              type="tel"
              autoComplete="tel"
              placeholder={t("edit.phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="edit-password">
              {t("validation.newPassword")}
            </FieldLabel>
            <Input
              id="edit-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <FieldDescription>
              {t("validation.newPasswordSub")}
            </FieldDescription>
          </Field>

          <Field>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? t("common.loading") : t("edit.saveChanges")}
            </Button>
            <FieldDescription className="text-center text-subtle">
              <button
                type="button"
                className="underline underline-offset-4 hover:text-foreground"
                onClick={() => router.push("/profile")}
              >
                {t("common.cancel")}
              </button>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </div>
  );
}
