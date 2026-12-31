import { cookies } from "next/headers";
import { LOCALE_COOKIE_NAME, parseLocale, type Locale } from "./types";

export async function getServerLocale(): Promise<Locale> {
  try {
    const store = await cookies();
    return parseLocale(store.get(LOCALE_COOKIE_NAME)?.value);
  } catch {
    return "en";
  }
}
