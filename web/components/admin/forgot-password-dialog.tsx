"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/lib/api";
import { useAdminForgotPassword, useAdminResetPassword } from "@/lib/queries";

/**
 * Admin "Forgot password?" — two-step, code-based.
 *
 * Step 1 (request) only emails a short code; it never changes the stored
 * password and never revokes sessions, so hitting it cannot lock the admin
 * out. Step 2 (confirm) presents the code and a new password — only then does
 * the password change and every session get revoked. The request response is
 * deliberately generic ("if an account exists, a code was sent"), so it does
 * not confirm whether an account or its email exists.
 */
export function ForgotPasswordDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const request = useAdminForgotPassword();
  const confirm = useAdminResetPassword();

  function reset() {
    setStep("request");
    setIdentifier("");
    setCode("");
    setNewPassword("");
    setConfirmPassword("");
  }

  function close(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) reset();
  }

  const handleRequest = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    request.mutate(identifier.trim(), {
      onSuccess: () => {
        toast.success("Check your email", {
          description:
            "If that account exists, a reset code was sent. Enter it below. Your current password still works until you finish.",
        });
        setStep("confirm");
      },
      onError: (error) =>
        toast.error(
          error instanceof ApiError ? error.message : "Could not send the reset code",
        ),
    });
  };

  const handleConfirm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword.length < 10) {
      toast.error("The new password must be at least 10 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("The passwords do not match");
      return;
    }
    confirm.mutate(
      { identifier: identifier.trim(), code: code.trim(), newPassword },
      {
        onSuccess: () => {
          toast.success("Password reset", {
            description: "Sign in with your new password. Other sessions were signed out.",
          });
          close(false);
        },
        onError: (error) =>
          toast.error(
            error instanceof ApiError ? error.message : "Could not reset the password",
          ),
      },
    );
  };

  return (
    <>
      <Button
        type="button"
        variant="link"
        className="h-auto p-0 text-xs font-normal text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        Forgot password?
      </Button>

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset the admin password</DialogTitle>
            <DialogDescription>
              {step === "request"
                ? "We email a one-time code to the account. Your current password keeps working until you complete the reset."
                : "Enter the code from your email and choose a new password."}
            </DialogDescription>
          </DialogHeader>

          {step === "request" ? (
            <form method="post" className="flex flex-col gap-4" onSubmit={handleRequest}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="reset-identifier">Username or email</FieldLabel>
                  <Input
                    id="reset-identifier"
                    className="h-10"
                    autoComplete="username"
                    placeholder="admin"
                    required
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                  />
                </Field>
                <Field>
                  <Button type="submit" className="h-10" disabled={request.isPending}>
                    {request.isPending ? "Sending…" : "Send reset code"}
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          ) : (
            <form method="post" className="flex flex-col gap-4" onSubmit={handleConfirm}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="reset-code">Reset code</FieldLabel>
                  <Input
                    id="reset-code"
                    className="h-10 tracking-[0.3em] uppercase"
                    autoComplete="one-time-code"
                    placeholder="XXXXXXXX"
                    maxLength={8}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.toUpperCase())}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="reset-new-password">New password</FieldLabel>
                  <PasswordInput
                    id="reset-new-password"
                    className="h-10"
                    autoComplete="new-password"
                    placeholder="At least 10 characters"
                    required
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="reset-confirm-password">Confirm new password</FieldLabel>
                  <PasswordInput
                    id="reset-confirm-password"
                    className="h-10"
                    autoComplete="new-password"
                    placeholder="Re-enter the new password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </Field>
                <Field>
                  <Button type="submit" className="h-10" disabled={confirm.isPending}>
                    {confirm.isPending ? "Resetting…" : "Set new password"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-8"
                    onClick={() => setStep("request")}
                  >
                    Didn’t get a code? Try again
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          )}

          <p className="text-xs text-muted-foreground">
            No email access? Reset it on the server:{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              php reset_admin_password.php &lt;username&gt; &lt;new-password&gt;
            </code>
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
