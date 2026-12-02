import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { canonicalSlug } from "../artists/service";
import { ensureIngested, type IngestDeps } from "../catalog/ingest";
import type { Db } from "../db/client";
import { artists, tracks } from "../db/schema";
import type { Pool } from "./pool";
import { catalogStampQuery, toReveal, toStamp } from "./service";

/** Game rules, sent with every game so the client never hardcodes them. */
export const RULES = {
  maxAttempts: 5,
  maxSkips: 3,
  /** Seconds of audio unlocked before attempt 1, 2, 3... */
  clipSeconds: [0.5, 1, 2, 4, 8],
} as const;

/**
 * What every game mode needs before the first song: the artist and the full
 * guess list. Returns `preparing` while the catalog is being imported; the
 * client polls until it is `ready`.
 */
export async function loadArtistGame(deps: IngestDeps & { db: Db; now: Date }, pool: Pool) {
  const ingestion = await ensureIngested(deps, pool.artistId, deps.now);
  if (ingestion.status === "preparing") return { status: "preparing" as const, progress: ingestion.progress };
  if (ingestion.status === "failed") {
    throw new TRPCError({ code: "NOT_FOUND", message: `Could not load this artist: ${ingestion.error}` });
  }

  const [artist, [options, stamp], slug] = await Promise.all([
    deps.db.query.artists.findFirst({ where: eq(artists.id, pool.artistId) }),
    deps.db.batch([
      deps.db
        .select({ id: tracks.id, title: tracks.title })
        .from(tracks)
        .where(eq(tracks.artistId, pool.artistId))
        .orderBy(asc(tracks.title)),
      catalogStampQuery(deps.db, pool.artistId),
    ]),
    canonicalSlug(deps.db, pool.artistId),
  ]);
  if (!artist) throw new TRPCError({ code: "NOT_FOUND", message: "Unknown artist" });

  return {
    status: "ready" as const,
    artist: { id: artist.id, name: artist.name, pictureUrl: artist.pictureUrl, slug: slug ?? String(artist.id) },
    // The guess list always holds every song, so it never hints at the pool.
    options,
    /** Which catalog `options` came from; see `catalogStampQuery`. */
    catalog: toStamp(stamp),
    rules: RULES,
  };
}

/** Checks a guess (or a skip, `guessId: null`) and reveals the answer once the game is over. */
export async function judgeGuess(db: Db, answerId: number, guessId: number | null, attempt: number) {
  const correct = guessId === answerId;
  const gameOver = correct || attempt >= RULES.maxAttempts;
  if (!gameOver) return { correct, reveal: null };

  const answer = await db.query.tracks.findFirst({ where: eq(tracks.id, answerId) });
  if (!answer) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Answer track missing" });
  return { correct, reveal: toReveal(answer) };
}
