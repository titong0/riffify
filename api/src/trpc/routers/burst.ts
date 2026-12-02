import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createRound, findRound } from "../../puzzle/burst";
import { judgeGuess, loadArtistGame, RULES } from "../../puzzle/game";
import { PoolSchema } from "../../puzzle/pool";
import { publicProcedure, router } from "../init";

/** Opaque round ids, as created by `createRound`. */
const RoundIdSchema = z.string().regex(/^[0-9a-f-]{36}$/);

/**
 * Burst mode: random songs from the same pool, one after another. It reuses
 * the curated catalog and the daily game's rules; only the answer source
 * differs (a round row instead of the day's puzzle).
 */
export const burstRouter = router({
  /** Artist and guess list, once per session. `preparing` while the catalog is imported. */
  start: publicProcedure
    .input(z.object({ pool: PoolSchema }))
    .query(async ({ ctx, input }) => {
      const game = await loadArtistGame(ctx, input.pool);
      return game.status === "preparing" ? game : { ...game, pool: input.pool };
    }),

  /** A new round. `recentRoundIds` (newest first) keeps songs from repeating within a session. */
  next: publicProcedure
    .input(z.object({ pool: PoolSchema, recentRoundIds: z.array(RoundIdSchema).max(60).default([]) }))
    .mutation(async ({ ctx, input }) => {
      const round = await createRound(ctx.db, input.pool, input.recentRoundIds, ctx.now);
      // `catalog` differs from the session's when the catalog was rebuilt since
      // `start`: the client then reloads the guess list before showing the round.
      return { roundId: round.id, audioUrl: `/api/audio/round/${round.id}`, catalog: round.catalog };
    }),

  guess: publicProcedure
    .input(
      z.object({
        roundId: RoundIdSchema,
        guessId: z.number().int().positive().nullable(),
        attempt: z.number().int().min(1).max(RULES.maxAttempts),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const round = await findRound(ctx.db, input.roundId);
      if (!round) throw new TRPCError({ code: "NOT_FOUND", message: "That round has expired" });
      return judgeGuess(ctx.db, round.trackId, input.guessId, input.attempt);
    }),
});
