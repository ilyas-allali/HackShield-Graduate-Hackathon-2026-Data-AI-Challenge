"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Globe2 } from "lucide-react";
import { LANGUAGE_COOKIE, translator, type Locale } from "./messages";

const Context = createContext({ ...translator("fr"), change: (_locale: Locale) => { void _locale; } });

export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const router = useRouter();
  const [locale, setLocale] = useState(initial);
  const value = useMemo(() => ({
    ...translator(locale),
    change(next: Locale) {
      document.cookie = `${LANGUAGE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
      setLocale(next);
      router.refresh();
    },
  }), [locale, router]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useI18n = () => useContext(Context);

export function LanguageSwitch() {
  const { locale, change } = useI18n();
  return <label className="cs-language">
    <Globe2 size={16} aria-hidden />
    <select aria-label={locale === "fr" ? "Langue de l’interface" : "Interface language"} value={locale}
      onChange={event => change(event.target.value === "en" ? "en" : "fr")}>
      <option value="fr" lang="fr">Français</option>
      <option value="en" lang="en">English</option>
    </select>
  </label>;
}
