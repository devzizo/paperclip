import i18n, { type InitOptions, type TOptions } from "i18next";
import { initReactI18next, useTranslation as useReactI18nextTranslation } from "react-i18next";

import { DEFAULT_LOCALE, i18nextResources, supportedLocales } from "./locales";

/** Languages the user can pick in the UI. Other locale files stay loadable. */
export const SELECTABLE_LOCALES = ["en", "ar"] as const;
export type SelectableLocale = (typeof SELECTABLE_LOCALES)[number];

export const LOCALE_STORAGE_KEY = "paperclip.locale";

function isSelectableLocale(value: unknown): value is SelectableLocale {
  return typeof value === "string" && (SELECTABLE_LOCALES as readonly string[]).includes(value);
}

function readStoredLocale(): SelectableLocale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isSelectableLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

const i18nextOptions: InitOptions = {
  resources: i18nextResources,
  lng: readStoredLocale(),
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: supportedLocales,
  defaultNS: "translation",
  interpolation: { escapeValue: false },
  returnObjects: false,
  initAsync: false,
};

void i18n.use(initReactI18next).init(i18nextOptions).catch((error: unknown) => {
  console.error("Failed to initialize i18next", error);
});

// Keep the document's `lang` and `dir` in step with the active language so
// RTL locales (Arabic) mirror the layout and pick their typography.
function applyDocumentLanguage(language: string | undefined) {
  if (typeof document === "undefined" || !language) return;
  const root = document.documentElement;
  root.lang = language;
  root.dir = i18n.dir(language);
}

applyDocumentLanguage(i18n.language);
i18n.on("languageChanged", applyDocumentLanguage);

/** Switch the UI language and remember the choice on this device. */
export function setLocale(locale: SelectableLocale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage can be unavailable in private contexts; switching still works.
  }
  void i18n.changeLanguage(locale);
}

export function t(key: string, options: TOptions = {}) {
  return i18n.t(key, options);
}

export const useTranslation = useReactI18nextTranslation;
export { i18n };
