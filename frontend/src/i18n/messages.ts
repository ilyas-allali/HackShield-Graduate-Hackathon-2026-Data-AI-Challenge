import french from "./fr.json";

export type Locale = "fr" | "en";
export const LANGUAGE_COOKIE = "claimshield_language";
export function parseLocale(value?: string): Locale {
  return value === "en" ? "en" : "fr";
}

const messages: Record<string, string> = french;
export function translator(locale: Locale) {
  // Display values only: identifiers, form values and cited source text stay in their original language.
  function t<T>(value: T, ...args: (string | number)[]): T extends string ? string : T;
  function t(value: unknown, ...args: (string | number)[]): unknown {
    if (typeof value !== "string") return value;
    const key = value.trim();
    if (!key) return value;
    const message = locale === "fr" && Object.hasOwn(messages, key) ? messages[key] : key;
    const rendered = args.length ? message.replace(/\{(\d+)\}/g, (token, i) => String(args[i] ?? token)) : message;
    return value.slice(0, value.length - value.trimStart().length) + rendered + value.slice(value.trimEnd().length);
  }
  return { locale, t };
}
