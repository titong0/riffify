import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { canonicalSlug } from "../../artists/service";
import { ensureIngested } from "../../catalog/ingest";
import { artists, tracks } from "../../db/schema";
import { PoolSchema, PuzzleDateSchema, utcDate, type Pool } from "../../puzzle/pool";
import { findPuzzle, getOrCreatePuzzle, toReveal } from "../../puzzle/service";
import { publicProcedure, router } from "../init";

/** Game rules, sent with every puzzle so the client never hardcodes them. */
export const RULES = {
  maxAttempts: 5,
  maxSkips: 3,
  /** Seconds of audio unlocked before attempt 1, 2, 3... */
  clipSeconds: [0.5, 1, 2, 4, 8],
} as const;

export function audioPath(pool: Pool, date: string) {
  return `/api/audio/artist/${pool.artistId}/${pool.mode}/${date}`;
}

export const puzzleRouter = router({
  /**
   * Today's puzzle for a pool. Returns `preparing` while the artist's catalog
   * is being imported; the client polls until it is `ready`.
   */
  today: publicProcedure.input(z.object({ pool: PoolSchema })).query(async ({ ctx, input }) => {
    const { pool } = input;
    const ingestion = await ensureIngested(ctx, pool.artistId, ctx.now);
    if (ingestion.status === "preparing") return { status: "preparing" as const };
    if (ingestion.status === "failed") {
      throw new TRPCError({ code: "NOT_FOUND", message: `Could not load this artist: ${ingestion.error}` });
    }

    const date = utcDate(ctx.now);
    const [artist, options, , slug] = await Promise.all([
      ctx.db.query.artists.findFirst({ where: eq(artists.id, pool.artistId) }),
      ctx.db
        .select({ id: tracks.id, title: tracks.title })
        .from(tracks)
        .where(eq(tracks.artistId, pool.artistId))
        .orderBy(asc(tracks.title)),
      // Created here so the puzzle exists before the audio request arrives.
      getOrCreatePuzzle(ctx.db, pool, date),
      canonicalSlug(ctx.db, pool.artistId),
    ]);
    if (!artist) throw new TRPCError({ code: "NOT_FOUND", message: "Unknown artist" });

    return {
      status: "ready" as const,
      date,
      pool,
      artist: { id: artist.id, name: artist.name, pictureUrl: artist.pictureUrl, slug: slug ?? String(artist.id) },
      // The guess list always holds every song, so it never hints at the pool.
      options,
      audioUrl: audioPath(pool, date),
      rules: RULES,
    };
  }),

  /** Checks a guess (or a skip, `guessId: null`). Reveals the answer when the game ends. */
  guess: publicProcedure
    .input(
      z.object({
        pool: PoolSchema,
        date: PuzzleDateSchema,
        guessId: z.number().int().positive().nullable(),
        attempt: z.number().int().min(1).max(RULES.maxAttempts),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.date > utcDate(ctx.now)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That puzzle has not started yet" });
      }
      const puzzle = await findPuzzle(ctx.db, input.pool, input.date);
      if (!puzzle) throw new TRPCError({ code: "NOT_FOUND", message: "No puzzle for that day" });

      const correct = input.guessId === puzzle.trackId;
      const gameOver = correct || input.attempt >= RULES.maxAttempts;
      if (!gameOver) return { correct, reveal: null };

      const answer = await ctx.db.query.tracks.findFirst({ where: eq(tracks.id, puzzle.trackId) });
      if (!answer) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Answer track missing" });
      return { correct, reveal: toReveal(answer) };
    }),
});
