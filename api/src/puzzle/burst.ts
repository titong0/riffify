import { eq, inArray, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { burstRounds } from "../db/schema";
import { pickTrack } from "./pick";
import type { Pool } from "./pool";
import { poolTrackIds } from "./service";

/** Rounds older than this are deleted; a round is played in minutes. */
const ROUND_TTL_MS = 24 * 60 * 60 * 1000;
/** Share of new rounds that also prune old ones, so pruning costs little. */
const PRUNE_PROBABILITY = 0.02;

/**
 * Starts a round with a random song from the pool. Songs from the session's
 * recent rounds are avoided until the pool runs out (same rule as daily puzzles).
 */
export async function createRound(db: Db, pool: Pool, recentRoundIds: string[], now: Date, random = Math.random) {
  const [candidates, recent] = await Promise.all([
    poolTrackIds(db, pool),
    recentRoundIds.length
      ? db
          .select({ id: burstRounds.id, trackId: burstRounds.trackId })
          .from(burstRounds)
          .where(inArray(burstRounds.id, recentRoundIds))
      : Promise.resolve([]),
  ]);
  if (candidates.length === 0) throw new Error(`pool ${pool.artistId}/${pool.mode} has no songs`);
  const trackById = new Map(recent.map((r) => [r.id, r.trackId]));
  const history = recentRoundIds.flatMap((id) => (trackById.has(id) ? [trackById.get(id)!] : []));

  const round = {
    id: crypto.randomUUID(),
    artistId: pool.artistId,
    mode: pool.mode,
    trackId: pickTrack(candidates, history),
    createdAt: now.toISOString(),
  };
  await db.insert(burstRounds).values(round);
  if (random() < PRUNE_PROBABILITY) {
    const cutoff = new Date(now.getTime() - ROUND_TTL_MS).toISOString();
    await db.delete(burstRounds).where(lt(burstRounds.createdAt, cutoff));
  }
  return round;
}

export function findRound(db: Db, id: string) {
  return db.query.burstRounds.findFirst({ where: eq(burstRounds.id, id) });
}
