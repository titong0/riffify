import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import type { Reveal } from "./trpc";

/**
 * Everything the browser remembers, validated on read. Bump VERSION to drop
 * incompatible old data instead of crashing on it.
 */
const VERSION = "v2";
const PREFIX = "sacala";
const key = (name: string) => `${PREFIX}:${VERSION}:${name}`;

/** Keys were once prefixed with the site's old name; carry them over once. */
try {
  const OLD = `riffify:${VERSION}:`;
  for (const old of Object.keys(localStorage).filter((k) => k.startsWith(OLD))) {
    const renamed = key(old.slice(OLD.length));
    if (localStorage.getItem(renamed) === null) localStorage.setItem(renamed, localStorage.getItem(old)!);
    localStorage.removeItem(old);
  }
} catch {
  // Storage blocked: nothing to migrate.
}

const RevealSchema = z.object({
  trackId: z.number(),
  title: z.string(),
  albumTitle: z.string(),
  coverUrl: z.string(),
  deezerUrl: z.string(),
}) satisfies z.ZodType<Reveal>;

export const AttemptSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("skip") }),
  z.object({ type: z.literal("fail"), trackId: z.number(), title: z.string() }),
  z.object({ type: z.literal("success"), trackId: z.number(), title: z.string() }),
]);
export type Attempt = z.infer<typeof AttemptSchema>;

const GameRecordSchema = z.object({
  date: z.string(),
  attempts: z.array(AttemptSchema),
  reveal: RevealSchema.nullable(),
});
export type GameRecord = z.infer<typeof GameRecordSchema>;

const StatsSchema = z.object({
  wins: z.number(),
  losses: z.number(),
  /** attemptsToWin[i] = games won on attempt i + 1 */
  attemptsToWin: z.array(z.number()),
  lastDate: z.string().nullable(),
});
export type Stats = z.infer<typeof StatsSchema>;

export const ArtistRefSchema = z.object({
  id: z.number(),
  name: z.string(),
  pictureUrl: z.string(),
  /** Missing in entries saved before artist URLs used names; links then use the id. */
  slug: z.string().optional(),
});
export type ArtistRef = z.infer<typeof ArtistRefSchema>;

function readRaw(name: string): string | null {
  try {
    return localStorage.getItem(key(name));
  } catch {
    return null;
  }
}

function parse<T>(raw: string | null, schema: z.ZodType<T>): T | null {
  if (raw === null) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function read<T>(name: string, schema: z.ZodType<T>): T | null {
  return parse(readRaw(name), schema);
}

/** Components subscribed with `useStored`; notified after every write in this tab. */
const listeners = new Set<() => void>();

function write<T>(name: string, value: T) {
  try {
    localStorage.setItem(key(name), JSON.stringify(value));
  } catch {
    // Private mode or full storage: the game still works, it just won't persist.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Other tabs fire "storage" events.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * A stored value that re-renders the component when it changes, in this tab
 * or another one. The snapshot is the raw string, which is stable between
 * renders, and it's parsed only when it changes.
 */
function useStored<T>(name: string, schema: z.ZodType<T>): T | null {
  const raw = useSyncExternalStore(subscribe, () => readRaw(name), () => null);
  return useMemo(() => parse(raw, schema), [raw, schema]);
}

export function loadGame(poolKey: string, date: string): GameRecord {
  const stored = read(`game:${poolKey}`, GameRecordSchema);
  return stored?.date === date ? stored : { date, attempts: [], reveal: null };
}

export function saveGame(poolKey: string, record: GameRecord) {
  write(`game:${poolKey}`, record);
}

export function loadStats(poolKey: string): Stats | null {
  return read(`stats:${poolKey}`, StatsSchema);
}

/** Records a finished game once per day. */
export function recordResult(poolKey: string, date: string, won: boolean, attempts: number, maxAttempts: number) {
  const stats = loadStats(poolKey) ?? { wins: 0, losses: 0, attemptsToWin: [], lastDate: null };
  if (stats.lastDate === date) return;
  const attemptsToWin = Array.from({ length: maxAttempts }, (_, i) => stats.attemptsToWin[i] ?? 0);
  if (won) attemptsToWin[attempts - 1] = (attemptsToWin[attempts - 1] ?? 0) + 1;
  write(`stats:${poolKey}`, {
    wins: stats.wins + (won ? 1 : 0),
    losses: stats.losses + (won ? 0 : 1),
    attemptsToWin,
    lastDate: date,
  });
}

const ArtistListSchema = z.array(ArtistRefSchema);

const NO_ARTISTS: ArtistRef[] = [];

const getFavorites = () => read("favorites", ArtistListSchema) ?? [];

/** Favorite artists, kept in sync with the star buttons. */
export function useFavorites(): ArtistRef[] {
  return useStored("favorites", ArtistListSchema) ?? NO_ARTISTS;
}

export function useIsFavorite(id: number): boolean {
  return useFavorites().some((a) => a.id === id);
}

export function toggleFavorite(artist: ArtistRef) {
  const favorites = getFavorites();
  const exists = favorites.some((a) => a.id === artist.id);
  write("favorites", exists ? favorites.filter((a) => a.id !== artist.id) : [...favorites, artist]);
}

export const getRecentlyPlayed = () => read("recent", ArtistListSchema) ?? [];

/**
 * Called when an artist's game opens: moves it to the top of the recent list
 * and refreshes its saved name, picture and slug if it's a favorite (entries
 * saved before slugs existed get one this way).
 */
export function rememberArtist(artist: ArtistRef) {
  write("recent", [artist, ...getRecentlyPlayed().filter((a) => a.id !== artist.id)].slice(0, 20));
  const favorites = getFavorites();
  const i = favorites.findIndex((a) => a.id === artist.id);
  const saved = favorites[i];
  if (saved && JSON.stringify(saved) !== JSON.stringify(artist)) {
    write("favorites", favorites.with(i, artist));
  }
}

const BurstBestSchema = z.object({ guessed: z.number().int().nonnegative(), ms: z.number().int().positive() });

/** Best burst mode run per pool: most songs guessed, then least time (penalties included). */
export function loadBurstBest(poolKey: string): z.infer<typeof BurstBestSchema> | null {
  return read(`burst-best:${poolKey}`, BurstBestSchema) ?? null;
}

export function saveBurstBest(poolKey: string, best: z.infer<typeof BurstBestSchema>) {
  write(`burst-best:${poolKey}`, best);
}
