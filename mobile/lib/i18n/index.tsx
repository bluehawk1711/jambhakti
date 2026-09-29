import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { en } from './en';
import { hi } from './hi';

export type Language = 'en' | 'hi';

export const LANGUAGES: { code: Language; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

const dictionaries: Record<Language, Record<string, string>> = { en, hi };

const STORAGE_KEY = '@jambhakti_language';

type TranslationKey = keyof typeof en;

type I18nContextValue = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey | string, fallback?: string, params?: Record<string, string | number>) => string;
};

/** Replace `{name}` placeholders in a translated string. */
function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match
  );
}

function lookup(dict: Record<string, string>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : undefined;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'hi') setLanguageState(saved);
      })
      .catch(() => {});
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    AsyncStorage.setItem(STORAGE_KEY, lang).catch(() => {});
  }, []);

  const t = useCallback(
    (
      key: TranslationKey | string,
      fallback?: string,
      params?: Record<string, string | number>
    ) => {
      const dict = dictionaries[language] ?? en;
      const raw = lookup(dict, key) ?? lookup(en, key) ?? fallback ?? key;
      return interpolate(raw, params);
    },
    [language]
  );

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Graceful fallback so components never crash outside the provider.
    return {
      language: 'en' as Language,
      setLanguage: () => {},
      t: (key: string, fallback?: string, params?: Record<string, string | number>) =>
        interpolate(lookup(en, key) ?? fallback ?? key, params),
    };
  }
  return ctx;
}
