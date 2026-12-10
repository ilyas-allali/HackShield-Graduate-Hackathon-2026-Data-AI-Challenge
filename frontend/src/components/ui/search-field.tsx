"use client";
import { useI18n } from "@/i18n/client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";

/* One search box for the whole app: icon, clear button, "/" to focus and
   Escape to clear. Works controlled (value + onValueChange, for live
   filtering) or uncontrolled (name + defaultValue, inside a GET form). */
export function SearchField({
  value,
  defaultValue = "",
  onValueChange,
  name,
  id,
  placeholder = "Search",
  required,
  pattern,
  shortcut = false,
  size = "md",
  className = "",
  children,
  "aria-label": ariaLabel,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  required?: boolean;
  pattern?: string;
  shortcut?: boolean;
  size?: "md" | "sm";
  className?: string;
  children?: ReactNode;
  "aria-label"?: string;
}) {
  const { t: tr } = useI18n();
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const input = useRef<HTMLInputElement>(null);

  function change(next: string) {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  }

  useEffect(() => {
    if (!shortcut) return;
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing =
        t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName || "");
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  return (
    <div className={`ui-search ui-search-${size} ${className}`}>
      <Search size={size === "sm" ? 15 : 17} className="ui-search-icon" aria-hidden />
      <input
        ref={input}
        type="search"
        id={id}
        name={name}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && text) {
            e.preventDefault();
            change("");
          }
        }}
        placeholder={tr(placeholder)}
        required={required}
        pattern={pattern}
        aria-label={tr(ariaLabel)}
        autoComplete="off"
        spellCheck={false}
      />
      {text ? (
        <button
          type="button"
          className="ui-search-clear"
          aria-label={tr("Clear search")}
          onClick={() => {
            change("");
            input.current?.focus();
          }}
        >
          <X size={14} />
        </button>
      ) : (
        shortcut && (
          <kbd className="ui-search-kbd" aria-hidden>
            /
          </kbd>
        )
      )}
      {children}
    </div>
  );
}
