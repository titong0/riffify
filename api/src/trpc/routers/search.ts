import { z } from "zod";
import { claimSlugs, searchArtists } from "../../artists/service";
import { publicProcedure, router } from "../init";

export const searchRouter = router({
  artists: publicProcedure
    .input(z.object({ q: z.string().trim().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      const results = await searchArtists(ctx.deezer, input.q);
      // Results are most-fans-first, so famous artists get the plain slug.
      const slugs = await claimSlugs(ctx.db, results, ctx.now);
      return results.map((artist) => ({ ...artist, slug: slugs.get(artist.id)! }));
    }),
});
