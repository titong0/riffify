/** Lowercase and strip accents, so "cancion" finds "Canción". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

import { locale } from "../i18n";

export function formatCount(n: number): string {
  return new Intl.NumberFormat(locale, { notation: "compact" }).format(n);
}

/** "0.5s" in English, "0,5s" in Spanish. */
export function formatSeconds(seconds: number): string {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(seconds)}s`;
}
