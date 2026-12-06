import { locales, type Locale } from '@tonetaste/theory';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en from './en.json';
import es from './es.json';

export type Lang = 'es' | 'en';
export type TextKey = keyof typeof es;

const TEXTS: Record<Lang, Record<TextKey, string>> = { es, en };
const STORAGE_KEY = 'tonetaste.lang';

/** Whether a text exists: Don Tempo's comments are optional companions of a line ("<key>.joke")). */
export const hasText = (key: string): key is TextKey => key in es;

interface I18n {
  lang: Lang;
  setLang(lang: Lang): void;
  /** Interface text, with `{name}` placeholders filled from `vars`. */
  t(key: TextKey, vars?: Record<string, string | number>): string;
  /** Theory texts of the engine (chord names, explanations) in the same language. */
  theory: Locale;
}

const I18nContext = createContext<I18n | null>(null);

/** Interface text outside React (for example, the name of the first cassette). */
export function translate(lang: Lang, key: TextKey, vars?: Record<string, string | number>): string {
  return TEXTS[lang][key].replace(/\{(\w+)\}/g, (whole, name: string) => String(vars?.[name] ?? whole));
}

export function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'es' || stored === 'en') return stored;
  } catch {
    // Storage can be blocked; fall back to the browser language.
  }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not being able to remember the language is not worth an error.
    }
  }, []);

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      theory: locales[lang],
      t: (key, vars) => translate(lang, key, vars),
    }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>');
  return value;
}
