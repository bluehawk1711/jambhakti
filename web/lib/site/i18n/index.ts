"use client";

/**
 * Web i18n — the dictionaries are copied verbatim from the RN app
 * (`mobile/lib/i18n/{en,hi}.ts`) so both targets speak from one vocabulary.
 *
 * Language lives in a persisted zustand store (localStorage) instead of a
 * provider: nothing has to wrap the tree, and any client component can call
 * `useTranslation()`.
 *
 * `hydrated` guards the first paint — the server always renders English, and
 * a stored "hi" is applied after mount, so there is no hydration mismatch.
 */

import { useMemo, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { en } from "./en";
import { hi } from "./hi";

export type Language = "en" | "hi";

export const LANGUAGES: {
  code: Language;
  label: string;
  nativeLabel: string;
}[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
];

const dictionaries: Record<Language, Record<string, string>> = { en, hi };

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (language) => set({ language }),
    }),
    { name: "jambhakti_language" },
  ),
);

/** Replace `{name}` placeholders — same syntax as the mobile `t()`. */
function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match,
  );
}

function lookup(dict: Record<string, string>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : undefined;
}

/**
 * Hydration flag without a `useEffect` + `setState` cascade: the server
 * snapshot is `false`, the client snapshot is the store's own
 * `hasHydrated()`. React renders English during hydration (matching SSR),
 * then re-renders once with the persisted language.
 */
const subscribeHydration = (onStoreChange: () => void) =>
  useLanguageStore.persist.onFinishHydration(onStoreChange);

const hasHydrated = () => useLanguageStore.persist.hasHydrated();

export function useTranslation() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    hasHydrated,
    () => false,
  );

  const t = useMemo(() => {
    // Until the store rehydrates, resolve against English (what SSR shipped).
    const active: Language = hydrated ? language : "en";
    const dict = dictionaries[active] ?? en;
    return (
      key: string,
      fallback?: string,
      params?: Record<string, string | number>,
    ) => {
      const raw =
        lookup(dict, key) ?? lookup(en, key) ?? fallback ?? key;
      return interpolate(raw, params);
    };
  }, [hydrated, language]);

  return { language, setLanguage, t };
}
