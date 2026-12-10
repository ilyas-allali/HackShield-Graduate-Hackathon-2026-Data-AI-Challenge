"use client";
import { useI18n } from "@/i18n/client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

/* The theme lives on <html class="dark">. An inline script in the root
   layout applies the saved choice before the first paint, so this button
   only reads the class and flips it. */
export const THEME_KEY = "cs-theme";

function subscribe(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

const isDark = () => document.documentElement.classList.contains("dark");

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t: tr } = useI18n();
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  function toggle() {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      /* storage blocked: the choice lasts for this page only */
    }
  }

  return (
    <button
      type="button"
      className={`ui-theme-toggle ${className}`}
      onClick={toggle}
      aria-label={tr(label)}
      aria-pressed={dark}
      title={tr(label)}
    >
      <Sun size={16} className="ui-theme-sun" aria-hidden />
      <Moon size={16} className="ui-theme-moon" aria-hidden />
    </button>
  );
}
