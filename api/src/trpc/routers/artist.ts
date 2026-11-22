import { z } from "zod";
import { resolveArtist } from "../../artists/service";
import { publicProcedure, router } from "../init";

export const artistRouter = router({
  /** The artist behind a URL (slug, old slug or Deezer id), or null. */
  resolve: publicProcedure
    .input(z.object({ ref: z.string().trim().min(1).max(120) }))
    .query(({ ctx, input }) => resolveArtist(ctx, input.ref)),
});
