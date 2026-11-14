"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/lib/api";
import { useChangePassword } from "@/lib/queries";

/**
 * Settings → Security: change the signed-in admin's password.
 *
 * Works without email, which makes it the primary recovery path once the
 * temporary password from "Forgot password?" has been used. The API keeps the
 * current session alive and revokes every other token.
 */
export function SecurityCard() {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (next.length < 10) {
      toast.error("Use at least 10 characters");
      return;
    }
    if (next !== confirm) {
      toast.error("The new passwords do not match");
      return;
    }
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          toast.success("Password updated", {
            description: "Every other admin session was signed out.",
          });
          setCurrent("");
          setNext("");
          setConfirm("");
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Could not change the password",
          ),
      },
    );
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 space-y-1">
        <h2 className="text-sm font-semibold">Security</h2>
        <p className="text-xs text-muted-foreground">
          Password for this admin account. Changing it signs out every other session.
        </p>
      </div>

      <form method="post" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="current-password">Current password</FieldLabel>
            <PasswordInput
              id="current-password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                minLength={10}
                required
                value={next}
                onChange={(event) => setNext(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                minLength={10}
                required
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </Field>
          </div>
          <Field>
            <FieldDescription>At least 10 characters.</FieldDescription>
            <Button
              type="submit"
              className="mt-2 self-start"
              disabled={change.isPending}
            >
              {change.isPending ? "Updating…" : "Update password"}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </section>
  );
}
