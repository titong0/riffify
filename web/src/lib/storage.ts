import { z } from "zod";
import type { Reveal } from "./trpc";

/**
 * Everything the browser remembers, validated on read. Bump VERSION to drop
 * incompatible old data instead of crashing on it.
 */
const VERSION = "v2";
const key = (name: string) => `riffify:${VERSION}:${name}`;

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

function read<T>(name: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = localStorage.getItem(key(name));
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function write<T>(name: string, value: T) {
  try {
    localStorage.setItem(key(name), JSON.stringify(value));
  } catch {
    // Private mode or full storage: the game still works, it just won't persist.
  }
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

export const getFavorites = () => read("favorites", ArtistListSchema) ?? [];
export const isFavorite = (id: number) => getFavorites().some((a) => a.id === id);
export function toggleFavorite(artist: ArtistRef): boolean {
  const favorites = getFavorites();
  const exists = favorites.some((a) => a.id === artist.id);
  write("favorites", exists ? favorites.filter((a) => a.id !== artist.id) : [...favorites, artist]);
  return !exists;
}

export const getRecentlyPlayed = () => read("recent", ArtistListSchema) ?? [];
export function addRecentlyPlayed(artist: ArtistRef) {
  write("recent", [artist, ...getRecentlyPlayed().filter((a) => a.id !== artist.id)].slice(0, 20));
}
