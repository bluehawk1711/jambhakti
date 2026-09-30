"use client"

import * as React from "react"

/**
 * Persisted UI-view preference (e.g. the dashboard/songs redesign toggles).
 *
 * Starts from `fallback` on first render — including SSR/prerender — and picks
 * up the stored value after mount, so restore is a one-click switch instead of
 * a code change.
 */
export function useViewPref<T extends string>(key: string, fallback: T) {
  const [value, setValue] = React.useState<T>(fallback)

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key)
      if (stored) setValue(stored as T)
    } catch {
      // Storage unavailable (private mode) — keep the fallback.
    }
  }, [key])

  const set = React.useCallback(
    (next: T) => {
      setValue(next)
      try {
        window.localStorage.setItem(key, next)
      } catch {
        // Ignore quota/private-mode failures — the in-memory value still applies.
      }
    },
    [key]
  )

  return [value, set] as const
}
