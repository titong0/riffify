/**
 * How well a folded title matches a folded query, lower is better, or null if
 * it doesn't contain it: the title starts with it (0), a word starts with it
 * (1), anywhere else (2). "on s" puts "On Sight" before "Closed On Sunday".
 */
export function matchRank(title: string, query: string): number | null {
  const at = title.indexOf(query);
  if (at === -1) return null;
  if (at === 0) return 0;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(title) ? 1 : 2;
}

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
