"use client";

/**
 * SearchSelect — legacy alias of AdvanceSelect.
 *
 * Kept so existing callers (entity-edit-sheet) compile unchanged; the
 * implementation lives in advance-select.tsx and now includes pagination.
 */

import { AdvanceSelect, type AdvanceSelectProps } from "@/components/ui/advance-select";

export type SearchSelectProps = AdvanceSelectProps;

export function SearchSelect(props: SearchSelectProps) {
  return <AdvanceSelect {...props} />;
}
