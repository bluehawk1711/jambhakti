"use client"

import { cn } from "@/lib/utils"

export interface ViewOption<T extends string> {
  value: T
  label: string
}

/**
 * Small segmented control shown above redesigned pages so the previous design
 * stays one click away (stored via `useViewPref`).
 */
export function ViewSwitch<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: ViewOption<T>[]
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <span className="text-[0.65rem] font-semibold tracking-widest text-muted-foreground uppercase">
        Design
      </span>
      <div className="flex items-center rounded-lg bg-muted p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
            className={cn(
              "rounded-md px-3 py-1 text-xs font-medium transition-colors",
              value === option.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
