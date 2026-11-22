import { z } from "zod";

/**
 * A pool is the set of songs a daily puzzle is drawn from. Today: an artist's
 * top songs or all of them. Playlists will become another `kind`.
 */
export const PoolSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("artist"),
    artistId: z.number().int().positive(),
    mode: z.enum(["top", "all"]),
  }),
]);
export type Pool = z.infer<typeof PoolSchema>;

export function poolId(pool: Pool): string {
  switch (pool.kind) {
    case "artist":
      return `artist:${pool.artistId}:${pool.mode}`;
  }
}

/** Puzzle days are UTC calendar days, as YYYY-MM-DD. */
export const PuzzleDateSchema = z.iso.date();

export function utcDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
