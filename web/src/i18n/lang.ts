/**
 * Language helpers shared by the app and the Pages Functions (no DOM here).
 * The language lives in a `lang` cookie so the edge (link previews) sees it too.
 */
export const LANGS = ["es", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_COOKIE = "lang";
export const isLang = (value: unknown): value is Lang => (LANGS as readonly unknown[]).includes(value);

/** Spanish if the browser lists Spanish anywhere; works for navigator.languages and Accept-Language alike. */
export function guessLang(preferred: readonly string[]): Lang {
  return preferred.some((l) => l.trim().toLowerCase().startsWith("es")) ? "es" : "en";
}

export function readLangCookie(cookie: string): Lang | null {
  const match = cookie.match(/(?:^|;\s*)lang=([^;]*)/);
  return isLang(match?.[1]) ? match[1] : null;
}
