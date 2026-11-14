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
import { ApiError } from "@/lib/api";
import { useAdminForgotPassword } from "@/lib/queries";

/**
 * Admin "Forgot password?" flow.
 *
 * The API mails a temporary password and revokes every existing admin
 * session. When SMTP is down the backend refuses before touching the stored
 * password, so a failed attempt can never lock the panel out — the toast
 * shows the API's reason and the CLI reset is offered as the fallback.
 */
export function ForgotPasswordDialog() {
  const [open, setOpen] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const reset = useAdminForgotPassword();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    reset.mutate(identifier.trim(), {
      onSuccess: (data) => {
        toast.success("Reset email sent", {
          description: `A temporary password was sent to ${data.email}. Other admin sessions were signed out.`,
        });
        setOpen(false);
        setIdentifier("");
      },
      onError: (error) =>
        toast.error(
          error instanceof ApiError ? error.message : "Could not send the reset email",
        ),
    });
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset the admin password</DialogTitle>
            <DialogDescription>
              We email a temporary password to the account, then sign out every open
              admin session.
            </DialogDescription>
          </DialogHeader>

          <form method="post" className="flex flex-col gap-4" onSubmit={handleSubmit}>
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
                <Button type="submit" className="h-10" disabled={reset.isPending}>
                  {reset.isPending ? "Sending…" : "Send temporary password"}
                </Button>
              </Field>
            </FieldGroup>
          </form>

          <p className="text-xs text-muted-foreground">
            No email? Reset it on the server:{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              php reset_admin_password.php &lt;username&gt; &lt;new-password&gt;
            </code>
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
