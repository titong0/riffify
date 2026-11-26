import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { chunk, D1_MAX_PARAMS, type Db } from "../db/client";
import { artists, burstRounds, ingestions, puzzles, tracks, type NewTrackRow } from "../db/schema";
import type { DeezerClient } from "../deezer/client";
import type { DeezerAlbum, DeezerArtist, DeezerTrack } from "../deezer/schemas";
import { poolId } from "../puzzle/pool";
import { fitsBudget, recordNeurons } from "./budget";
import { buildCatalog, groupSongs, type AlbumTrack, type SongGroup } from "./build";
import { isAmbiguous, pickOriginals, type AiRunner } from "./curate";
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

/**
 * Bump when the catalog rules change: every ready catalog with an older
 * version is rebuilt in the background on its next visit.
 * 1: ISRC grouping, model-picked originals, live-only songs kept.
 */
export const CATALOG_VERSION = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
/** How often a ready catalog is compared with Deezer for new releases. */
const RECHECK_MS = 30 * DAY_MS;
/** When the model failed and the rules chose instead, try again this soon. */
const RECURATE_MS = DAY_MS;
/** Leave at least this much of the `waitUntil` window for the model; otherwise skip it. */
const MIN_AI_BUDGET_MS = 5_000;
const IMPORT_BUDGET_MS = 25_000;
/** Releases fetched per import, most followed first. */
const MAX_RELEASES = 150;
/** How often the import writes its progress for the "preparing" screen. */
const PROGRESS_EVERY_MS = 1_000;
/** A catalog waiting for the model is retried this long after its import. */
const PENDING_RETRY_MS = 10 * 60 * 1000;

export interface ImportProgress {
  done: number;
  total: number;
  /** Rough seconds left, from the pace so far (or a typical pace before any release is in). */
  etaSeconds: number;
}

export type IngestionState =
  | { status: "ready" }
  | { status: "preparing"; progress: ImportProgress | null }
  | { status: "failed"; error: string };

/** Releases Deezer serves per second in practice (rate limit: 50 requests / 5 s). */
const TYPICAL_RELEASES_PER_SECOND = 8;
/** Grouping and writing the catalog after the last release. */
const FINISHING_SECONDS = 2;

export function importProgress(row: IngestionRow, now: Date): ImportProgress | null {
  const { progressDone: done, progressTotal: total } = row;
  if (done === null || total === null) return null;
  const elapsed = (now.getTime() - Date.parse(row.startedAt)) / 1000;
  const left = total - done;
  const seconds =
    done >= 3 && elapsed > 0 ? (elapsed / done) * left : Math.max(0, total / TYPICAL_RELEASES_PER_SECOND - elapsed);
  return { done, total, etaSeconds: Math.max(1, Math.ceil(seconds + FINISHING_SECONDS)) };
}

export class ArtistNotFoundError extends Error {
  constructor(readonly artistId: number) {
    super(`Deezer has no artist ${artistId}`);
  }
}

export interface IngestDeps {
  db: Db;
  deezer: DeezerClient;
  /** Workers AI; null where the binding is missing (the rules choose alone). */
  ai: AiRunner | null;
  waitUntil: (p: Promise<unknown>) => void;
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
export async function ensureIngested(deps: IngestDeps, artistId: number, now = new Date()): Promise<IngestionState> {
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
    await maybeRefresh(deps, existing, now);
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
        .set({
          status: "running",
          attempts: sql`${ingestions.attempts} + 1`,
          startedAt,
          error: null,
          progressDone: null,
          progressTotal: null,
        })
        .where(and(eq(ingestions.artistId, artistId), eq(ingestions.startedAt, existing.startedAt)))
        .returning({ artistId: ingestions.artistId });
      claimed = updated.length === 1;
    }
  }

  if (claimed) {
    deps.waitUntil(
      importArtist(deps, artistId).catch(async (error: unknown) => {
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
  return { status: "preparing", progress: existing && !claimed ? importProgress(existing, now) : null };
}

type IngestionRow = typeof ingestions.$inferSelect;

/** Why a ready catalog should be looked at again, or null if it is fresh. */
export function refreshReason(row: IngestionRow, now: Date): "version" | "recurate" | "recheck" | null {
  const checked = row.checkedAt ? Date.parse(row.checkedAt) : 0;
  const age = now.getTime() - checked;
  // A refresh claimed this recently may still be running.
  if (age < STALE_RUNNING_MS) return null;
  if (row.catalogVersion < CATALOG_VERSION) return "version";
  if (row.curation === "rules" && age > RECURATE_MS) return "recurate";
  if (row.curation === "pending" && age > PENDING_RETRY_MS) return "recurate";
  if (age > RECHECK_MS) return "recheck";
  return null;
}

/**
 * Stale-while-revalidate for ready catalogs: visitors keep playing the
 * current one while it is checked in the background. `checked_at` is the
 * lock: the request that moves it forward does the work.
 */
async function maybeRefresh(deps: IngestDeps, row: IngestionRow, now: Date) {
  const reason = refreshReason(row, now);
  if (!reason) return;
  // Don't fetch the whole discography again just to find the AI budget spent.
  if (reason === "recurate" && !(await fitsBudget(deps.db, now, 1))) return;
  const claimed = await deps.db
    .update(ingestions)
    .set({ checkedAt: now.toISOString() })
    .where(
      and(
        eq(ingestions.artistId, row.artistId),
        row.checkedAt === null ? isNull(ingestions.checkedAt) : eq(ingestions.checkedAt, row.checkedAt),
      ),
    )
    .returning({ artistId: ingestions.artistId });
  if (claimed.length !== 1) return;

  deps.waitUntil(
    refreshArtist(deps, row, reason).catch(async (error: unknown) => {
      console.error(`refresh of artist ${row.artistId} failed`, error);
      // Try again in a day rather than a month.
      const retryAt = new Date(Date.now() - RECHECK_MS + DAY_MS).toISOString();
      await deps.db.update(ingestions).set({ checkedAt: retryAt }).where(eq(ingestions.artistId, row.artistId));
    }),
  );
}

async function refreshArtist(deps: IngestDeps, row: IngestionRow, reason: "version" | "recurate" | "recheck") {
  const albums = await deps.deezer.getAlbums(row.artistId);
  const fingerprint = await releaseFingerprint(albums);
  if (reason === "recheck" && fingerprint === row.fingerprint) {
    // Nothing new was released; only the top songs may have moved.
    await refreshTopSongs(deps, row.artistId);
    console.log(`artist ${row.artistId}: no new releases`);
    return;
  }
  console.log(`artist ${row.artistId}: rebuilding catalog (${reason})`);
  await importArtist(deps, row.artistId, { albums });
}

/** Hash of the artist's release ids: changes when anything is released or removed. */
export async function releaseFingerprint(albums: Pick<DeezerAlbum, "id">[]): Promise<string> {
  const ids = albums.map((a) => a.id).sort((a, b) => a - b).join(",");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ids));
  return [...new Uint8Array(digest).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function refreshTopSongs(deps: IngestDeps, artistId: number) {
  const top = await deps.deezer.getTopTracks(artistId, 50);
  const keys = [...new Set(top.map((t) => titleKey(t.title_short || t.title)))].slice(0, D1_MAX_PARAMS - 1);
  await deps.db
    .update(tracks)
    .set({ isTop: keys.length ? inArray(tracks.titleKey, keys) : sql`0` })
    .where(eq(tracks.artistId, artistId));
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
 * Track ids that are the answer of a game someone may be playing: daily
 * puzzles from yesterday on (time zones) and recent burst rounds. A rebuild
 * keeps exactly these rows so those games stay winnable.
 */
async function activeAnswers(db: Db, artistId: number, now: Date): Promise<number[]> {
  const yesterday = new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);
  const recent = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
  const [daily, burst] = await Promise.all([
    db
      .select({ trackId: puzzles.trackId })
      .from(puzzles)
      .where(
        and(
          inArray(puzzles.poolId, [
            poolId({ kind: "artist", artistId, mode: "top" }),
            poolId({ kind: "artist", artistId, mode: "all" }),
          ]),
          gte(puzzles.date, yesterday),
        ),
      ),
    db
      .selectDistinct({ trackId: burstRounds.trackId })
      .from(burstRounds)
      .where(and(eq(burstRounds.artistId, artistId), gte(burstRounds.createdAt, recent))),
  ]);
  return [...new Set([...daily, ...burst].map((r) => r.trackId))];
}

interface FetchedCatalog {
  artist: DeezerArtist;
  /** Every release, for the fingerprint; only the most followed ones are fetched. */
  albums: DeezerAlbum[];
  albumTracks: AlbumTrack[];
  top: DeezerTrack[];
  groups: SongGroup[];
}

/**
 * Fetches the artist's releases from Deezer, reporting progress in the
 * ingestion row. Huge discographies (Grateful Dead has 247 releases, mostly
 * concert recordings) only fetch the most followed `MAX_RELEASES`, so the
 * import fits in the `waitUntil` window.
 */
async function fetchCatalog(
  deps: Pick<IngestDeps, "db" | "deezer">,
  artistId: number,
  knownAlbums?: DeezerAlbum[],
): Promise<FetchedCatalog> {
  const { db, deezer } = deps;
  const artist = await deezer.getArtist(artistId);
  if (!artist) throw new ArtistNotFoundError(artistId);
  const [top, albums] = await Promise.all([
    deezer.getTopTracks(artistId, 50),
    knownAlbums ? Promise.resolve(knownAlbums) : deezer.getAlbums(artistId),
  ]);
  const releases = [...albums].sort((a, b) => (b.fans ?? 0) - (a.fans ?? 0)).slice(0, MAX_RELEASES);

  let done = 0;
  let lastReport = 0;
  const report = async (force = false) => {
    if (!force && Date.now() - lastReport < PROGRESS_EVERY_MS) return;
    lastReport = Date.now();
    await db
      .update(ingestions)
      .set({ progressDone: done, progressTotal: releases.length })
      .where(eq(ingestions.artistId, artistId));
  };
  await report(true);

  const albumTracks: AlbumTrack[] = (
    await mapLimit(releases, ALBUM_CONCURRENCY, async (album) => {
      const list = (await deezer.getAlbumTracks(album.id)).map((track) => ({ ...track, album }));
      done++;
      await report();
      return list;
    })
  ).flat();

  const groups = groupSongs(artistId, albumTracks);
  if (groups.length === 0) throw new Error(`no playable songs for artist ${artistId}`);
  return { artist, albums, albumTracks, top, groups };
}

/**
 * Imports an artist in two steps, so visitors never wait for the model:
 * 1. fetch from Deezer and publish the catalog with the rules' choices;
 * 2. if some songs are ambiguous, ask the model (within the daily free budget
 *    and the time left) and publish again with its picks.
 * A catalog that couldn't be curated stays `pending` and is retried later.
 */
export async function importArtist(
  deps: Pick<IngestDeps, "db" | "deezer" | "ai">,
  artistId: number,
  { albums, now = new Date() }: { albums?: DeezerAlbum[]; now?: Date } = {},
) {
  const started = Date.now();
  const catalog = await fetchCatalog(deps, artistId, albums);
  const ambiguous = catalog.groups.filter(isAmbiguous).length;
  await writeCatalog(deps.db, catalog, undefined, ambiguous ? "pending" : null, now);
  if (ambiguous) await curateCatalog(deps, catalog, ambiguous, started, now);
}

async function curateCatalog(
  deps: Pick<IngestDeps, "db" | "deezer" | "ai">,
  catalog: FetchedCatalog,
  ambiguous: number,
  started: number,
  now: Date,
) {
  const { artist } = catalog;
  const timeLeft = IMPORT_BUDGET_MS - (Date.now() - started);
  const skip = !deps.ai
    ? "no AI binding"
    : timeLeft < MIN_AI_BUDGET_MS
      ? `${timeLeft} ms left`
      : !(await fitsBudget(deps.db, now, ambiguous))
        ? "daily AI budget spent"
        : null;
  if (skip) {
    console.log(`curation ${artist.name} (${artist.id}): postponed, ${skip}`);
    return;
  }

  const result = await pickOriginals(deps.ai!, artist.name, catalog.groups, { timeoutMs: timeLeft });
  await recordNeurons(deps.db, now, result.usage.neurons, result.usage.requests);
  console.log(
    `curation ${artist.name} (${artist.id}): ${catalog.groups.length} songs, ${result.asked} asked, ${result.picks.size} picked, ` +
      `${result.usage.promptTokens} in / ${result.usage.completionTokens} out tokens, ${result.usage.neurons.toFixed(0)} neurons`,
  );
  await writeCatalog(deps.db, catalog, result.picks, result.complete ? "ai" : "rules", now);
}

/**
 * Replaces the artist's tracks and marks the import `ready` in a single D1
 * batch (one implicit transaction), so readers never see a half-written
 * catalog. Answers of games in progress keep their exact track.
 */
async function writeCatalog(
  db: Db,
  { artist, albums, albumTracks, top, groups }: FetchedCatalog,
  picks: ReadonlyMap<number, number> | undefined,
  curation: "pending" | "ai" | "rules" | null,
  now: Date,
) {
  const artistId = artist.id;
  const answers = await activeAnswers(db, artistId, now);
  const byId = new Map(albumTracks.map((t) => [t.id, t]));
  const pinned = new Map(answers.flatMap((id) => (byId.has(id) ? [[id, byId.get(id)!] as const] : [])));
  const rows = buildCatalog(
    artistId,
    groups,
    new Set(top.map((t) => t.id)),
    new Set(top.map((t) => titleKey(t.title_short || t.title))),
    { picks, pinned },
  );
  for (const row of rows) row.coverUrl ||= artist.picture_medium;
  // An answer Deezer no longer lists (or that is now a medley) keeps its old row.
  const kept = new Set(rows.map((r) => r.id));
  const orphanIds = answers.filter((id) => !kept.has(id));
  const orphans: NewTrackRow[] = orphanIds.length
    ? await db.select().from(tracks).where(inArray(tracks.id, orphanIds))
    : [];

  const finishedAt = new Date().toISOString();
  const fingerprint = await releaseFingerprint(albums);
  const artistValues = {
    name: artist.name,
    pictureUrl: artist.picture_xl ?? artist.picture_medium,
    fans: artist.nb_fan,
    updatedAt: finishedAt,
  };
  const statements: BatchItem<"sqlite">[] = [
    db
      .insert(artists)
      .values({ id: artistId, ...artistValues })
      .onConflictDoUpdate({ target: artists.id, set: artistValues }),
    db.delete(tracks).where(eq(tracks.artistId, artistId)),
    ...chunk([...rows, ...orphans], Math.floor(D1_MAX_PARAMS / TRACK_COLUMNS)).map((part) =>
      // A track id can only belong to one artist's catalog; the newest import wins.
      db
        .insert(tracks)
        .values(part)
        .onConflictDoUpdate({
          target: tracks.id,
          set: {
            artistId: sql`excluded.artist_id`,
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
      .set({
        status: "ready",
        error: null,
        finishedAt,
        checkedAt: finishedAt,
        fingerprint,
        catalogVersion: CATALOG_VERSION,
        curation,
      })
      .where(eq(ingestions.artistId, artistId)),
  ];
  await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
}
