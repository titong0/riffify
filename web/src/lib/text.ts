/** Lowercase and strip accents, so "cancion" finds "Canción". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

import { site } from "../brand/site";

export function formatCount(n: number): string {
  return new Intl.NumberFormat(site.locale, { notation: "compact" }).format(n);
}

/** "0.5s" in English, "0,5s" in Spanish. */
export function formatSeconds(seconds: number): string {
  return `${new Intl.NumberFormat(site.locale, { maximumFractionDigits: 1 }).format(seconds)}s`;
}
