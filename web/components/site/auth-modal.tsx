"use client";

/**
 * Listener auth modal — opens when a guest presses play (brief: playback is
 * locked behind auth). On success it signs the user in AND replays the
 * pending play that triggered the modal.
 *
 * Built from shared shadcn pieces: Dialog + Tabs (login/register) + Field.
 */

import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { GoogleSignInButton } from "@/components/site/google-sign-in-button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SiteApiError } from "@/lib/site/api";
import { SITE_GOOGLE_CLIENT_ID } from "@/lib/site/config";
import {
  useSiteForgotPassword,
  useSiteGoogleLogin,
  useSiteLogin,
  useSiteRegister,
  useSiteResetPassword,
} from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import type { ApiUser } from "@/lib/site/types";

const emailOf = (user: ApiUser) => String(user.email ?? "");
const nameOf = (user: ApiUser, fallback: string) => String(user.name ?? fallback);
const idOf = (user: ApiUser) => Number(user.user_id ?? 0);

/**
 * Turn the backend's terse rejection into something a listener can act on.
 *
 * The API answers with strings like "Email is not found !". The panel used
 * to swallow those and show "Sign-in failed — the API returned no user id",
 * which told the visitor nothing. Admin accounts live in a different table,
 * so signing in with one has to read as "account not found", too.
 */
function friendlyAuthError(message: string): string {
  const text = message.trim();
  if (/^Email is not found\s*!?$/i.test(text)) {
    return "Account not found — check the email address. (Admin accounts sign in through the admin panel.)";
  }
  if (/^Password is invalid\s*!?$/i.test(text)) {
    return "That password does not match this account. Check it and try again, or use Forgot password to reset it.";
  }
  if (/^(Sorry\s*!\s*)?Your account is suspended\.?$/i.test(text)) {
    return "This account is suspended. Please contact support.";
  }
  return text || "Sign-in failed — please try again.";
}

export function AuthModal() {
  const open = useSiteUi((s) => s.authOpen);
  const closeAuth = useSiteUi((s) => s.closeAuth);
  const takePendingPlay = useSiteUi((s) => s.takePendingPlay);
  const signIn = useSiteUser((s) => s.signIn);
  const playTrusted = useSitePlayer((s) => s.playTrusted);

  const login = useSiteLogin();
  const register = useSiteRegister();
  const google = useSiteGoogleLogin();
  const forgot = useSiteForgotPassword();
  const reset = useSiteResetPassword();

  const [tab, setTab] = useState("login");
  // "forgot" = email step, "reset" = code + new password step (mobile parity).
  const [mode, setMode] = useState<"auth" | "forgot" | "reset">("auth");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  /** Sign in + replay whatever play request opened this modal. */
  const completeAuth = (user: ApiUser, welcome: string) => {
    const userId = idOf(user);
    if (!userId) {
      toast.error(
        "Account not found — the server did not return an account for this email.",
      );
      return;
    }
    signIn({
      userId,
      name: nameOf(user, email),
      email: emailOf(user),
      avatarUrl: String(user.avatar_url ?? "") || undefined,
    });
    closeAuth();
    toast.success(welcome);

    const pending = takePendingPlay();
    if (pending) {
      playTrusted(pending.track, pending.queue, pending.queueIndex);
    }
  };

  const errorMessage = (error: unknown) =>
    error instanceof SiteApiError
      ? friendlyAuthError(error.message)
      : error instanceof Error && error.message.trim()
        ? error.message
      : "Something went wrong — please retry";

  const handleLogin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (user) => completeAuth(user, `Welcome back, ${nameOf(user, emailOf(user))}`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  const handleRegister = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    register.mutate(
      { name: name.trim(), email: email.trim(), password },
      {
        onSuccess: (user) => completeAuth(user, `Account created — welcome, ${name.trim()}`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  /**
   * Step 1 — ask the backend to email a reset code.
   *
   * The password is NOT changed here and the answer never says whether the
   * address is registered, so the form never has to special-case "not found".
   */
  const handleForgot = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    forgot.mutate(email.trim(), {
      onSuccess: () => {
        toast.success("Reset code sent", {
          description:
            "If that address has an account, we've emailed an 8-character code.",
        });
        setCode("");
        setNewPassword("");
        setMode("reset");
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  /** Step 2 — present the emailed code and set the new password. */
  const handleReset = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    reset.mutate(
      { email: email.trim(), code: code.trim(), newPassword },
      {
        onSuccess: () => {
          toast.success("Password updated", {
            description: "Sign in with your new password.",
          });
          setCode("");
          setNewPassword("");
          setPassword("");
          setTab("login");
          setMode("auth");
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  /**
   * Google ID token → session. The token was verified server-side; the API
   * answers with the same row shape as user_login and /api/site moves the
   * session token into the HttpOnly cookie before the browser sees it.
   */
  const handleGoogle = (idToken: string) => {
    google.mutate(idToken, {
      onSuccess: (user) =>
        completeAuth(user, `Welcome, ${nameOf(user, emailOf(user))}`),
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  const pending = useSiteUi((s) => s.pendingPlay);
  const busy = login.isPending || register.isPending || google.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeAuth();
      }}
    >
      {/* Cap the height and scroll: on short screens the card was taller
          than the viewport, so the Google button below the tabs was cut off. */}
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {mode === "auth"
              ? "Sign in to play"
              : mode === "forgot"
                ? "Reset password"
                : "Choose a new password"}
          </DialogTitle>
          <DialogDescription>
            {mode === "auth"
              ? pending
                ? "Playback is for registered listeners — sign in and your song starts right away."
                : "Browse freely, sign in to play music and save favourites."
              : mode === "forgot"
                ? "Enter your email and we'll send you a reset code."
                : "Enter the code from your email and pick a new password."}
          </DialogDescription>
        </DialogHeader>

        {mode !== "auth" ? (
          <form
            className="flex flex-col gap-4"
            method="post"
            onSubmit={mode === "forgot" ? handleForgot : handleReset}
          >
            <FieldGroup>
              {mode === "forgot" ? (
                <Field>
                  <FieldLabel htmlFor="site-forgot-email">Email</FieldLabel>
                  <Input
                    id="site-forgot-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
              ) : (
                <>
                  <Field>
                    <FieldLabel htmlFor="site-reset-code">Reset code</FieldLabel>
                    <Input
                      id="site-reset-code"
                      autoComplete="one-time-code"
                      spellCheck={false}
                      placeholder="8-character code"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="site-reset-password">New password</FieldLabel>
                    <PasswordInput
                      id="site-reset-password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={200}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </Field>
                </>
              )}
              <Field>
                <Button
                  type="submit"
                  disabled={mode === "forgot" ? forgot.isPending : reset.isPending}
                  className="gap-2"
                >
                  <MailCheck className="size-4" />
                  {mode === "forgot"
                    ? forgot.isPending
                      ? "Sending…"
                      : "Send reset code"
                    : reset.isPending
                      ? "Updating…"
                      : "Reset password"}
                </Button>
                <FieldDescription className="text-center">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground"
                    onClick={() => setMode(mode === "reset" ? "forgot" : "auth")}
                  >
                    <ArrowLeft className="size-3" />
                    {mode === "reset" ? "Use a different email" : "Back to sign in"}
                  </button>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        ) : (
        <>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full">
            <TabsTrigger value="login" className="flex-1">
              Log in
            </TabsTrigger>
            <TabsTrigger value="register" className="flex-1">
              Register
            </TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form className="flex flex-col gap-4" method="post" onSubmit={handleLogin}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="site-email">Email</FieldLabel>
                  <Input
                    id="site-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="site-password">Password</FieldLabel>
                  <PasswordInput
                    id="site-password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>                  <Field>
                    <Button type="submit" disabled={busy}>
                      {login.isPending ? "Signing in…" : "Log in"}
                    </Button>
                    <FieldDescription className="text-center">
                      <button
                        type="button"
                        className="underline underline-offset-4 hover:text-foreground"
                        onClick={() => setMode("forgot")}
                      >
                        Forgot password?
                      </button>
                    </FieldDescription>
                    <FieldDescription className="text-center">
                      New here? Switch to Register above.
                    </FieldDescription>
                  </Field>
              </FieldGroup>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form className="flex flex-col gap-4" method="post" onSubmit={handleRegister}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="site-name">Name</FieldLabel>
                  <Input
                    id="site-name"
                    autoComplete="name"
                    placeholder="Your name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="site-register-email">Email</FieldLabel>
                  <Input
                    id="site-register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="site-register-password">Password</FieldLabel>
                  <PasswordInput
                    id="site-register-password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <Field>
                  <Button type="submit" disabled={busy}>
                    {register.isPending ? "Creating account…" : "Create account"}
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          </TabsContent>
        </Tabs>

        {SITE_GOOGLE_CLIENT_ID ? (
          <>
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium text-muted-foreground">or</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <GoogleSignInButton onCredential={handleGoogle} />
          </>
        ) : null}
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}
