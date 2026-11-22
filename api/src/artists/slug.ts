/** Longest slug we generate, cut at a word boundary. */
const MAX_LENGTH = 80;

/**
 * URL name for an artist: lowercase, accents removed, words joined by "-".
 * "Serú Girán" → "seru-giran". Letters from non-Latin scripts are kept.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) return "artist";
  if (slug.length <= MAX_LENGTH) return slug;
  const cut = slug.slice(0, MAX_LENGTH);
  return cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut;
}

/** The n-th slug tried for a name: "virus", "virus-2", "virus-3"... */
export function candidate(base: string, n: number): string {
  return n === 1 ? base : `${base}-${n}`;
}

/** Whether `slug` is one of the candidates for `base`. */
export function isCandidateOf(slug: string, base: string): boolean {
  if (slug === base) return true;
  if (!slug.startsWith(`${base}-`)) return false;
  const suffix = slug.slice(base.length + 1);
  return /^[1-9]\d*$/.test(suffix) && suffix !== "1";
}

/** Search text to try when someone types an unknown slug: "virus-2" → "virus". */
export function slugToQuery(slug: string): string {
  return slug.replace(/-\d+$/, "").replace(/-/g, " ").trim();
}
