import { and, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { puzzles, tracks, type TrackRow } from "../db/schema";
import { pickTrack } from "./pick";
import { poolId, type Pool } from "./pool";

/** Below this many top songs, "top" mode falls back to the whole catalog. */
const MIN_TOP_SONGS = 8;

export async function poolTrackIds(db: Db, pool: Pool): Promise<number[]> {
  const all = await db
    .select({ id: tracks.id, isTop: tracks.isTop })
    .from(tracks)
    .where(eq(tracks.artistId, pool.artistId));
  if (pool.mode === "top") {
    const top = all.filter((t) => t.isTop);
    if (top.length >= MIN_TOP_SONGS) return top.map((t) => t.id);
  }
  return all.map((t) => t.id);
}

export async function findPuzzle(db: Db, pool: Pool, date: string) {
  return db.query.puzzles.findFirst({
    where: and(eq(puzzles.poolId, poolId(pool)), eq(puzzles.date, date)),
  });
}

/**
 * Returns the pool's puzzle for `date`, creating it if needed. Creation is
 * `INSERT ... ON CONFLICT DO NOTHING` + re-read, so concurrent first visitors
 * all end up with the same song.
 */
export async function getOrCreatePuzzle(db: Db, pool: Pool, date: string) {
  const existing = await findPuzzle(db, pool, date);
  if (existing) return existing;

  const id = poolId(pool);
  const [candidates, history] = await Promise.all([
    poolTrackIds(db, pool),
    db
      .select({ trackId: puzzles.trackId })
      .from(puzzles)
      .where(eq(puzzles.poolId, id))
      .orderBy(desc(puzzles.date)),
  ]);
  const trackId = pickTrack(
    candidates,
    history.map((h) => h.trackId),
  );
  await db
    .insert(puzzles)
    .values({ poolId: id, date, trackId, createdAt: new Date().toISOString() })
    .onConflictDoNothing();
  const created = await findPuzzle(db, pool, date);
  if (!created) throw new Error(`puzzle for ${id} on ${date} vanished after insert`);
  return created;
}

/** The answer as shown once the game is over. */
export function toReveal(track: TrackRow) {
  return {
    trackId: track.id,
    title: track.title,
    albumTitle: track.albumTitle,
    coverUrl: track.coverUrl,
    deezerUrl: `https://www.deezer.com/track/${track.id}`,
  };
}
export type Reveal = ReturnType<typeof toReveal>;
