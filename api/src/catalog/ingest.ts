import { and, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { chunk, D1_MAX_PARAMS, type Db } from "../db/client";
import { artists, ingestions, tracks } from "../db/schema";
import type { DeezerClient } from "../deezer/client";
import { buildCatalog, INCLUDED_RECORD_TYPES, type AlbumTrack } from "./build";
import { titleKey } from "./normalize";

/**
 * Imports run in `waitUntil`, which Cloudflare stops 30 s after the response.
 * A "running" row older than this belongs to an import that was cut off, so
 * the next request takes over instead of leaving visitors on "preparing".
 */
const STALE_RUNNING_MS = 45_000;
const MAX_ATTEMPTS = 5;
const ALBUM_CONCURRENCY = 6;
const TRACK_COLUMNS = 10;

export type IngestionState =
  | { status: "ready" }
  | { status: "preparing" }
  | { status: "failed"; error: string };

export class ArtistNotFoundError extends Error {
  constructor(readonly artistId: number) {
    super(`Deezer has no artist ${artistId}`);
  }
}

/** Retry failed imports with exponential backoff: 30 s, 1 min, 2 min... */
function retryAfterMs(attempts: number) {
  return 30_000 * 2 ** Math.max(0, attempts - 1);
}

/**
 * Makes sure an artist's catalog is imported. Returns immediately; if this
 * call claims the import, it runs in the background via `waitUntil` and the
 * client polls until `ready`.
 *
 * The `ingestions` row is the lock: the first request inserts it, and stale or
 * failed rows are re-claimed with a compare-and-set on `started_at`, so two
 * concurrent requests never import the same artist twice.
 */
export async function ensureIngested(
  deps: { db: Db; deezer: DeezerClient; waitUntil: (p: Promise<unknown>) => void },
  artistId: number,
  now = new Date(),
): Promise<IngestionState> {
  const { db } = deps;
  const startedAt = now.toISOString();
  const existing = await db.query.ingestions.findFirst({ where: eq(ingestions.artistId, artistId) });

  let claimed = false;
  if (!existing) {
    const inserted = await db
      .insert(ingestions)
      .values({ artistId, status: "running", attempts: 1, startedAt })
      .onConflictDoNothing()
      .returning({ artistId: ingestions.artistId });
    claimed = inserted.length === 1;
  } else if (existing.status === "ready") {
    return { status: "ready" };
  } else {
    const age = now.getTime() - Date.parse(existing.startedAt);
    const reclaimable =
      (existing.status === "running" && age > STALE_RUNNING_MS) ||
      (existing.status === "failed" &&
        existing.attempts < MAX_ATTEMPTS &&
        age > retryAfterMs(existing.attempts));
    if (existing.status === "failed" && !reclaimable && existing.attempts >= MAX_ATTEMPTS) {
      return { status: "failed", error: existing.error ?? "import failed" };
    }
    if (reclaimable) {
      const updated = await db
        .update(ingestions)
        .set({ status: "running", attempts: sql`${ingestions.attempts} + 1`, startedAt, error: null })
        .where(and(eq(ingestions.artistId, artistId), eq(ingestions.startedAt, existing.startedAt)))
        .returning({ artistId: ingestions.artistId });
      claimed = updated.length === 1;
    }
  }

  if (claimed) {
    deps.waitUntil(
      importArtist(deps.db, deps.deezer, artistId).catch(async (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`import of artist ${artistId} failed`, error);
        await db
          .update(ingestions)
          .set({
            status: "failed",
            error: message.slice(0, 500),
            finishedAt: new Date().toISOString(),
            // A missing artist will not appear by retrying.
            ...(error instanceof ArtistNotFoundError ? { attempts: MAX_ATTEMPTS } : {}),
          })
          .where(eq(ingestions.artistId, artistId));
      }),
    );
  }
  return { status: "preparing" };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Fetches everything from Deezer first, then writes artist + tracks + the
 * `ready` flag in a single D1 batch (one implicit transaction), so readers
 * never see a half-imported catalog.
 */
export async function importArtist(db: Db, deezer: DeezerClient, artistId: number) {
  const artist = await deezer.getArtist(artistId);
  if (!artist) throw new ArtistNotFoundError(artistId);

  const [top, albums] = await Promise.all([deezer.getTopTracks(artistId, 50), deezer.getAlbums(artistId)]);
  const releases = albums.filter((album) => INCLUDED_RECORD_TYPES.has(album.record_type));
  const albumTracks: AlbumTrack[] = (
    await mapLimit(releases, ALBUM_CONCURRENCY, async (album) =>
      (await deezer.getAlbumTracks(album.id)).map((track) => ({ ...track, album })),
    )
  ).flat();

  const rows = buildCatalog(
    artistId,
    albumTracks,
    new Set(top.map((t) => t.id)),
    new Set(top.map((t) => titleKey(t.title_short || t.title))),
  );
  if (rows.length === 0) throw new Error(`no playable songs for artist ${artistId}`);

  const now = new Date().toISOString();
  const statements: BatchItem<"sqlite">[] = [
    db
      .insert(artists)
      .values({ id: artistId, name: artist.name, pictureUrl: artist.picture_xl ?? artist.picture_medium, fans: artist.nb_fan, updatedAt: now })
      .onConflictDoUpdate({
        target: artists.id,
        set: { name: artist.name, pictureUrl: artist.picture_xl ?? artist.picture_medium, fans: artist.nb_fan, updatedAt: now },
      }),
    ...chunk(rows, Math.floor(D1_MAX_PARAMS / TRACK_COLUMNS)).map((part) =>
      db
        .insert(tracks)
        .values(part)
        .onConflictDoUpdate({
          target: tracks.id,
          set: {
            title: sql`excluded.title`,
            titleKey: sql`excluded.title_key`,
            albumId: sql`excluded.album_id`,
            albumTitle: sql`excluded.album_title`,
            coverUrl: sql`excluded.cover_url`,
            rank: sql`excluded.rank`,
            durationSec: sql`excluded.duration_sec`,
            isTop: sql`excluded.is_top`,
          },
        }),
    ),
    db
      .update(ingestions)
      .set({ status: "ready", error: null, finishedAt: now })
      .where(eq(ingestions.artistId, artistId)),
  ];
  await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
}
