"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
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
          router.replace("/dashboard");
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
    <form className={cn("flex flex-col gap-6", className)} onSubmit={handleSubmit} {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Jambhakti Admin</h1>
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
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field>
          <Button type="submit" disabled={login.isPending}>
            {login.isPending ? "Signing in…" : "Login"}
          </Button>
        </Field>
        <FieldSeparator>Secure access</FieldSeparator>
        <Field>
          <FieldDescription className="text-center">
            Sessions last 7 days · rate-limited after repeated failures
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}
