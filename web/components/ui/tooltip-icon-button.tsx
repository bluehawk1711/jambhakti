"use client";

/**
 * TooltipIconButton — every icon-only admin button gets a name on hover.
 *
 * Wraps the shared Button (all variants/sizes pass through) in the Base UI
 * tooltip already mounted under AdminShell's TooltipProvider (delay 150ms).
 * `aria-label` is set from `label`, so screen readers and tooltips share
 * one source of truth.
 */

import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type ButtonProps = ComponentProps<typeof Button>;

export function TooltipIconButton({
  label,
  side = "top",
  sideOffset = 6,
  className,
  children,
  ...props
}: ButtonProps & {
  /** Tooltip + aria-label text. */
  label: string;
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            className={cn(className)}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={sideOffset}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
