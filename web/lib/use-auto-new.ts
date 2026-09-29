"use client";

import { useEffect, useState } from "react";

/**
 * Detects `?new=1` in the URL (used by the BloomMenu "New X" items),
 * then strips the param so a refresh doesn't reopen the sheet.
 */
export function useAutoNew(): boolean {
  const [flag, setFlag] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setFlag(true);
      params.delete("new");
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        window.location.pathname + (query ? `?${query}` : ""),
      );
    }
  }, []);

  return flag;
}
