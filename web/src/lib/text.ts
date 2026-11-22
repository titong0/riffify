/** Lowercase and strip accents, so "cancion" finds "Canción". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

import { site } from "../brand/site";

export function formatCount(n: number): string {
  return new Intl.NumberFormat(site.locale, { notation: "compact" }).format(n);
}
