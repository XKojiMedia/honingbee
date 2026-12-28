import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { messages, type Locale, type MessageKey, type TranslateParams } from "./messages";

const LOCALE_COOKIE = "honingbee_locale";
const LOCALES: Locale[] = ["en", "nl"];

export function localeTag(locale: Locale): string {
  return locale === "nl" ? "nl-NL" : "en-US";
}

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";").map((part) => part.trim());
  for (const cookie of cookies) {
    const [name, value] = cookie.split("=");
    if (name === LOCALE_COOKIE && value && LOCALES.includes(value as Locale)) {
      return value as Locale;
    }
  }
  return null;
}

function writeCookieLocale(locale: Locale): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
}

function initialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const fromCookie = readCookieLocale();
  if (fromCookie) return fromCookie;
  const browser = window.navigator.language?.toLowerCase() ?? "";
  return browser.startsWith("nl") ? "nl" : "en";
}

let currentLocale: Locale = initialLocale();

export function getCurrentLocale(): Locale {
  return currentLocale;
}

export function getCurrentLocaleTag(): string {
  return localeTag(currentLocale);
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: TranslateParams,
): string {
  const template = messages[locale][key] ?? messages.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
    params[name] === undefined ? "" : String(params[name]),
  );
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, params?: TranslateParams) => string;
}

const fallbackValue: I18nContextValue = {
  locale: "en",
  setLocale: () => {},
  t: (key, params) => translate("en", key, params),
};

const I18nContext = createContext<I18nContextValue>(fallbackValue);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  currentLocale = locale;

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = localeTag(locale);
    }
  }, [locale]);

  function setLocale(next: Locale) {
    currentLocale = next;
    writeCookieLocale(next);
    setLocaleState(next);
  }

  const value: I18nContextValue = {
    locale,
    setLocale,
    t: (key, params) => translate(locale, key, params),
  };
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function translateError(error: unknown, locale: Locale): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") {
      const key = `error.${code}` as MessageKey;
      if (key in messages.en) {
        return translate(locale, key);
      }
    }
  }
  return error instanceof Error ? error.message : String(error);
}

export type { Locale, MessageKey };
