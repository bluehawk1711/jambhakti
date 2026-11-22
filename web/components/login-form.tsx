"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/lib/api";
import { navigateAfterAuth } from "@/lib/admin-navigation";
import { useLogin } from "@/lib/queries";
import { useAuthStore } from "@/lib/store/useAuthStore";

export function LoginForm({ className, ...props }: React.ComponentProps<"form">) {
  const router = useRouter();
  const signIn = useAuthStore((s) => s.signIn);
  const login = useLogin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    login.mutate(
      { username: username.trim(), password },
      {
        onSuccess: (data) => {
          // The BFF has already stored the token in an HttpOnly cookie; the
          // client only keeps the profile for display.
          signIn(data.admin);
          toast.success(`Welcome back, ${data.admin.username}`);
          // Navigate after the sign-in. navigateAfterAuth falls back to a hard
          // navigation if the client router does not land, so a stale
          // prefetched route can never strand the admin on this screen.
          navigateAfterAuth(router);
        },
        onError: (error) => {
          const message =
            error instanceof ApiError ? error.message : "Login failed — please retry";
          toast.error(message);
        },
      },
    );
  };

  return (
    <form
      // Native fallback is POST: a GET submit would put the username and
      // password in the URL (?username=…&password=…) whenever JS has not
      // hydrated yet, leaking credentials into history, logs and Referer.
      method="post"
      className={cn("flex w-full flex-col gap-6", className)}
      onSubmit={handleSubmit}
      {...props}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Jambh Bhakti Admin</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Sign in to manage bhajans, listeners and everything in between
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="username">Username</FieldLabel>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            placeholder="admin"
            required
            className="h-10"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field>
          <Button type="submit" className="h-10" disabled={login.isPending}>
            {login.isPending ? "Signing in…" : "Login"}
          </Button>
        </Field>
        <FieldSeparator>Secure access</FieldSeparator>
      </FieldGroup>
    </form>
  );
}
