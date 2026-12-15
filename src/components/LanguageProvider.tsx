"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getDictionary, type AppLanguage, type Dictionary } from "@/lib/i18n";

const UI_LANG_STORAGE_KEY = "mailvet_ui_lang";

interface LanguageContextValue {
  lang: AppLanguage;
  isHindi: boolean;
  isUrdu: boolean;
  t: Dictionary;
  setLanguage: (next: AppLanguage) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  isHindi: false,
  isUrdu: false,
  t: getDictionary("en"),
  setLanguage: () => {},
  toggleLanguage: () => {},
});

function applyDocumentLanguage(next: AppLanguage) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = next;
  document.documentElement.dir = next === "ur" ? "rtl" : "ltr";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<AppLanguage>("en");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const stored = localStorage.getItem(UI_LANG_STORAGE_KEY);
        const initial: AppLanguage =
          stored === "ur" ? "ur" : stored === "hi" ? "hi" : "en";
        setLang(initial);
        applyDocumentLanguage(initial);
      } catch {
        applyDocumentLanguage("en");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = useCallback((next: AppLanguage) => {
    setLang(next);
    applyDocumentLanguage(next);
    try {
      localStorage.setItem(UI_LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(lang === "en" ? "hi" : "en");
  }, [lang, setLanguage]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isHindi: lang === "hi",
        isUrdu: lang === "ur",
        t: getDictionary(lang),
        setLanguage,
        toggleLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useAppLanguage() {
  return useContext(LanguageContext);
}
