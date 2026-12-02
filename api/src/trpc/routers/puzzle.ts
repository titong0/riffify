import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { judgeGuess, loadArtistGame, RULES } from "../../puzzle/game";
import { PoolSchema, PuzzleDateSchema, utcDate, type Pool } from "../../puzzle/pool";
import { findPuzzle, getOrCreatePuzzle } from "../../puzzle/service";
import { publicProcedure, router } from "../init";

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
    let game = await loadArtistGame(ctx, pool);
    if (game.status === "preparing") return game;

    const date = utcDate(ctx.now);
    // Created here so the puzzle exists before the audio request arrives.
    const puzzle = await getOrCreatePuzzle(ctx.db, pool, date);
    // A rebuild between reading the guess list and picking the song can leave
    // the answer out of the list. Rebuilds keep the answers of active puzzles,
    // so reading the list again now always includes it.
    if (!game.options.some((o) => o.id === puzzle.trackId)) {
      game = await loadArtistGame(ctx, pool);
      if (game.status === "preparing") return game;
    }
    return { ...game, date, pool, audioUrl: audioPath(pool, date) };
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

      return judgeGuess(ctx.db, puzzle.trackId, input.guessId, input.attempt);
    }),
});
