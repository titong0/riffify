/**
 * Words that mark a track as a variant of another song. They are only matched
 * against the version part of a title ("(Live)", "- Remix", Deezer's
 * `title_version`), never the song name itself, so "Beat It" or "Radio Ga Ga"
 * are safe.
 */
const VARIANT_PATTERN =
  /\b(live|en vivo|en directo|ao vivo|remix|remixed|mix|demo|instrumental|karaoke|acoustic|acustic[oa]|unplugged|commentary|rehearsal|ensayo|session|sesion|version|edit|reprise|sped up|slowed|a cappella|acapella)\b/;

/** Lowercase, strip accents and punctuation, collapse whitespace. */
export function fold(text: string): string {
  return text
    .replace(/[°ºª]/g, " ")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

/** Text in brackets plus anything after " - " ("Song - Remastered 2011"). */
function versionParts(title: string): string[] {
  const parts = [...title.matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1] ?? "");
  const dash = title.match(/\s[-–—]\s(.+)$/);
  if (dash?.[1]) parts.push(dash[1]);
  return parts;
}

/** Song name without version/feature decorations. */
export function baseTitle(title: string): string {
  return title
    .replace(/[([][^)\]]*[)\]]/g, " ")
    .replace(/\s[-–—]\s.+$/, " ")
    .replace(/\s(feat\.?|ft\.?|featuring)\s.+$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Key used to decide that two tracks are the same song. Spaces are dropped so
 * "Pic Nic" / "Picnic" and "T.V." / "TV" collapse together.
 */
export function titleKey(title: string): string {
  return (fold(baseTitle(title)) || fold(title)).replace(/\s+/g, "");
}

/** Version markers glued to the end of a title without brackets. */
const TRAILING_VARIANT = /\s(remix|mix|en vivo|live)$/;

export function isVariant(title: string, titleVersion = ""): boolean {
  // Medleys: "Song A / Song B".
  if (/\s\/\s/.test(title)) return true;
  if (TRAILING_VARIANT.test(fold(baseTitle(title)))) return true;
  const candidates = [titleVersion, ...versionParts(title)].map(fold).filter(Boolean);
  // "Remastered" / "Remaster 2011" are the same recording, not a variant.
  return candidates.some((part) => !/^remaster/.test(part) && VARIANT_PATTERN.test(part));
}

/**
 * Title with an unbracketed version note cut off the end: "En Camino- Veranek
 * Mix", "Lo Que Sangra Versión Remix" and "Song - Live" become the song name.
 * Null when there is no such note. Only used to attach variant-only tracks to
 * a song that exists under the plain name.
 */
export function variantStem(title: string): string | null {
  const dash = title.match(/^(.+?)\s*[-–—]\s*([^-–—]+)$/);
  if (dash?.[1] && dash[2] && VARIANT_PATTERN.test(fold(dash[2]))) return dash[1].trim();
  const trailing = title.match(/^(.+?)\s+(?:versi[oó]n\s+)?(?:\S+\s+)?(?:remix|mix|en vivo|live)$/i);
  if (trailing?.[1]) return trailing[1].trim();
  return null;
}
