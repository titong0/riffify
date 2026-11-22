import { z } from "zod";
import { publicProcedure, router } from "../init";

export const searchRouter = router({
  artists: publicProcedure
    .input(z.object({ q: z.string().trim().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      const results = await ctx.deezer.searchArtists(input.q, 15);
      // Deezer's relevance order often puts homonymous tiny artists first.
      return results
        .filter((a) => a.nb_album > 0)
        .sort((a, b) => b.nb_fan - a.nb_fan)
        .map((a) => ({ id: a.id, name: a.name, pictureUrl: a.picture_medium, fans: a.nb_fan }));
    }),
});
