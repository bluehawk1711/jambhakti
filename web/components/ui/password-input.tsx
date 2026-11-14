"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "cn";

import { Input } from "@/components/ui/input";

/**
 * Password input with a show/hide toggle.
 *
 * Used by the admin sign-in form and the listener auth modal so both flows
 * behave the same. The toggle is a real <button type="button"> so it never
 * submits the surrounding form, and it exposes pressed state to screen
 * readers instead of relying on the icon alone.
 */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = React.useState(false);
  const label = visible ? "Hide password" : "Show password";

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("h-10 pr-11", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
