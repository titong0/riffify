import { artistRouter } from "./routers/artist";
import { burstRouter } from "./routers/burst";
import { puzzleRouter } from "./routers/puzzle";
import { searchRouter } from "./routers/search";
import { router } from "./init";

export const appRouter = router({
  search: searchRouter,
  artist: artistRouter,
  puzzle: puzzleRouter,
  burst: burstRouter,
});

/** The only thing the web app imports from the API: types, never code. */
export type AppRouter = typeof appRouter;
