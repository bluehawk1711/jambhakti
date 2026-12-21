"use client";

/**
 * Edit Profile — mirror of mobile/app/(tabs)/profile/edit.tsx: name, email,
 * phone + optional new password (empty keeps the old one per backend
 * user_profile_update). On success the persisted session is updated too, so
 * the topbar chip and profile card reflect the new name immediately.
 *
 * The stored phone number lives only in the database (login never returns
 * it), so the form waits for `user_profile` and seeds every field from that
 * row — mounting first would show a blank phone field, and saving it would
 * write an empty number over the one on file.
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/site/ab/states";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteApiError } from "@/lib/site/api";
import { useTranslation } from "@/lib/site/i18n";
import { useSiteProfile, useSiteProfileUpdate } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field-row placeholder while the server profile is loading. */
function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-5 pb-6" aria-busy>
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="space-y-4 rounded-2xl border border-hairline bg-elevated p-5 sm:p-6">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        ))}
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
    </div>
  );
}

export default function EditProfilePage() {
  const user = useSiteUser((s) => s.user);
  const hydrated = useSiteUser((s) => s.hydrated);
  const openAuth = useSiteUi((s) => s.openAuth);
  const profile = useSiteProfile(user?.userId);

  if (hydrated && !user) {
    return (
      <EmptyState
        title="Sign in first"
        hint="Your profile is tied to your account — sign in to edit it."
        action={
          <Button className="mt-1" onClick={() => openAuth()}>
            Sign in
          </Button>
        }
      />
    );
  }

  // Key on userId: the form mounts (and prefills from the values passed in)
  // only once the session exists and the server row has arrived — no effect
  // needed to copy profile → field values.
  if (!user) return null;

  // The phone number only exists server-side, so hold the form until the row
  // lands. A failed read (e.g. a stale session) falls back to the session
  // values below rather than blocking the whole screen.
  if (profile.isPending) return <ProfileSkeleton />;

  const initial = {
    name: profile.data?.name || user.name,
    email: profile.data?.email || user.email,
    phone: profile.data?.phone ?? "",
  };

  return <EditProfileForm key={user.userId} user={user} initial={initial} />;
}

function EditProfileForm({
  user,
  initial,
}: {
  user: { userId: number; name: string; email: string; avatarUrl?: string };
  initial: { name: string; email: string; phone: string };
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const signIn = useSiteUser((s) => s.signIn);
  const signOut = useSiteUser((s) => s.signOut);
  const update = useSiteProfileUpdate();

  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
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
    if (password.trim() && (password.trim().length < 8 || password.trim().length > 200)) {
      toast.error(t("edit.failed"), {
        description: "Password must be between 8 and 200 characters.",
      });
      return;
    }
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
            // The update response has no row; keep the Google photo already
            // held by the session instead of replacing it with undefined,
            // and carry the phone we just saved so it stays visible.
            avatarUrl: user.avatarUrl,
            phone: phone.trim(),
          });
          setPassword("");
          setTouched(false);
          toast.success(t("edit.saved"), {
            description: t("edit.savedSub"),
          });
          router.push("/profile");
        },
        onError: (error) => {
          const message = error instanceof SiteApiError ? error.message : t("edit.errorSub");
          toast.error(t("edit.failed"), { description: message });
          if (
            error instanceof SiteApiError &&
            /password was updated/i.test(error.message)
          ) {
            signOut();
            router.replace("/");
          }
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
              minLength={8}
              maxLength={200}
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
