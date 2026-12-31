export type Locale = "en" | "bn";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "coalitionhub_locale";

export function parseLocale(value: string | null | undefined): Locale {
  return value === "bn" ? "bn" : "en";
}
