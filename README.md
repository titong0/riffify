# Riffify / Sacala

Riffify is a web app for playing Heardle with any artist: every day (UTC) each artist gets a
song, and you guess it from as little audio as possible. **Sacala** is the same game in Spanish,
with its own name and a Japanese-inspired white and red look.

| Site    | Language | URL                        |
| ------- | -------- | -------------------------- |
| Riffify | English  | https://riffify.pages.dev  |
| Sacala  | Spanish  | https://sacala.pages.dev   |

Both sites are built from the same code, call the same API and share the database, so an artist
has the same song of the day on both.

- **Top songs** or **ALL SONGS** mode per artist, for casual fans and try-hards.
- Guesses are checked on the server; the answer is only revealed when the game ends.
- Favorites, recently played and per-artist stats live in `localStorage`.
- Songs and 30-second previews come from the public Deezer API.

## Architecture

```
browser ──► Pages "riffify" (English build) ─┐
browser ──► Pages "sacala"  (Spanish build) ─┤ functions/api/[[path]].ts
                                             └─service binding──► Worker "riffify-api"
                                                                  Hono + tRPC + Drizzle ──► D1 "riffify"
                                                                                        └─► Deezer API
```

The API Worker has no public URL (`workers_dev: false`); it is only reachable through the
Pages projects, so each site and the API share one origin and need no CORS.

| Package | What                                                                                   |
| ------- | -------------------------------------------------------------------------------------- |
| `api/`  | Hono app: tRPC at `/api/trpc`, audio stream at `/api/audio/...`, D1 schema/migrations |
| `web/`  | React 19 SPA: TanStack Router (file routes), TanStack Query, Tailwind 4               |

### The client/server bridge

1. **Types flow one way.** Drizzle schema → tRPC procedures with Zod inputs →
   `export type AppRouter` (`api/src/trpc/router.ts`). The web app imports that **type only**
   (`import type { AppRouter } from "api/router"`) and infers every input and output from it.
   Nothing is declared twice.
2. **Client:** `web/src/lib/trpc.ts` creates one `queryClient` and a
   `createTRPCOptionsProxy<AppRouter>` (the tRPC pattern for client-only SPAs). Both go into the
   TanStack Router context.
3. **Routes:** loaders prefetch with
   `context.queryClient.ensureQueryData(context.trpc.puzzle.today.queryOptions({ pool }))`, and
   components read the same data with `useSuspenseQuery(trpc.puzzle.today.queryOptions(...))`.
   Search params are validated with Zod (`validateSearch`). Loading, error and not-found screens
   are set once on the router.
4. **Server:** `api/src/index.ts` builds per-request dependencies (Drizzle over `env.DB`, the
   Deezer client, `waitUntil`) and hands them to tRPC as context. Procedures live in
   `api/src/trpc/routers/*`; game logic lives in plain modules (`catalog/`, `puzzle/`) with unit
   tests.
5. **Errors:** procedures throw `TRPCError`; Zod issues are flattened into `error.data.zodError`
   (for developers). The client does not retry 4xx errors, and `errorMessage()` shows users a
   message in the site's language chosen by tRPC error code.
6. **Non-JSON stays outside tRPC:** the puzzle audio is a plain Hono route that proxies Deezer's
   preview (with Range support) without revealing which track it is.

### Brands (one codebase, two sites)

The brand is picked at build time: `BRAND=sacala vite build` writes `web/dist/sacala`.

- `web/src/brand/config.ts`: name, language, URL, share image, icons and fonts per site. Vite
  uses it to write each `index.html` `<head>`, so link previews (which don't run JavaScript)
  come out in the right language.
- `web/src/i18n/`: `en.ts` defines every UI string; `es.ts` must have the same keys (type-checked).
  Components use `t.section.key`.
- `web/src/globals.css`: components only use semantic color tokens (`bg-surface`, `text-ink`,
  `bg-accent`…). Riffify's dark purple values are the defaults; `[data-brand="sacala"]` overrides
  them with paper, ink and red, and adds the background sun and seigaiha waves.
- `web/src/brand/riffify.tsx`, `sacala.tsx`: the only brand-specific components (nav logo and
  home header).
- `__BRAND__` is a build-time constant, so each bundle contains only its own language and UI.
- Progress, favorites and stats live in each site's `localStorage`, so they don't carry over
  between the two domains.

### Artist URLs

Games live at `/artist/soda-stereo` (top songs) and `/artist/soda-stereo/all`. The name in the URL
(the slug) is the artist name in lowercase, without accents, with words joined by "-".

- `artist_slugs` maps slugs to Deezer artist ids. The slug is the primary key, so two artists can
  never share one; homonyms get `virus-2`, `virus-3`. Claims are `INSERT ... ON CONFLICT DO NOTHING`.
- Slugs are claimed when artists show up in search results, most fans first, so the best known
  artist gets the plain name.
- Rows are never deleted. If Deezer renames an artist, it claims a new slug and the old one
  redirects. The canonical slug is the newest row.
- `artist.resolve` also accepts a Deezer id (links from before slugs) and slugs nobody has claimed
  yet (typed by hand: it searches Deezer for the words and claims slugs for the results). The
  route redirects to the canonical URL, so `/artist/4345?mode=all` becomes `/artist/soda-stereo/all`.
- Puzzles, audio and saved stats keep using the Deezer id internally.

### Data and reliability

- `artists`, `tracks` (one row per distinct song after dropping live versions, remixes and
  duplicates), `ingestions` (import state and lock), `puzzles` (primary key `(pool_id, date)`).
- The first visit to an artist claims the `ingestions` row and imports the catalog in the
  background (`waitUntil`). The client polls until it is ready. Everything Deezer returns is
  written in **one D1 batch**, so a half-imported artist is never visible.
- Today's puzzle is created with `INSERT ... ON CONFLICT DO NOTHING` and then re-read, so
  concurrent first visitors get the same song. Songs don't repeat until the pool is exhausted.

## Development

Requires Node and pnpm.

```sh
pnpm install
pnpm db:migrate:local   # create the local D1 tables
pnpm dev                # API on 127.0.0.1:8787, Riffify on http://127.0.0.1:5190
pnpm dev:sacala         # API on 127.0.0.1:8787, Sacala on http://127.0.0.1:5191
pnpm test               # unit tests (api)
pnpm typecheck
```

Vite proxies `/api` to the local API Worker. After changing `api/src/db/schema.ts`, run
`pnpm --filter api db:generate` and apply the new migration locally and remotely.

### Seeding popular artists

The first visit to an artist imports its catalog, which shows a "preparing" screen for a few
seconds. `pnpm seed` imports a list of popular artists ahead of time (Argentine artists and
international rock, in `tools/seed/artists.ts`) through the public API, the same way a visitor
would: it searches each name, which also claims its URL slug, then opens today's puzzle and
waits until the import finishes.

```sh
pnpm seed --dry-run                          # show which Deezer artist each name maps to
pnpm seed --url https://riffify.pages.dev    # seed production (both sites share the database)
pnpm seed --list argentina                   # or: rock, all (default)
```

When a name has a better-known homonym, pin the Deezer id in the list (`{ name: "Virus", id: ... }`).

## Deployment

Uses a Cloudflare API token in `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` (never
committed).

```sh
pnpm --filter api db:migrate:remote   # only when there are new migrations
pnpm run deploy                       # API first, then builds and deploys both sites
```

`pnpm deploy:web` deploys only the two Pages projects (`riffify` and `sacala`). The API is deployed
first so both sites keep working while they update; API changes must stay compatible with the
sites that are still live.

## License

This project is licensed under the [MIT License](LICENSE).
