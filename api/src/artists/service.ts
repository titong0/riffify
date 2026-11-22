import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { artists, artistSlugs } from "../db/schema";
import type { DeezerClient } from "../deezer/client";
import { candidate, isCandidateOf, slugify, slugToQuery } from "./slug";

/** How many "-N" suffixes to try before giving up (never reached in practice). */
const MAX_CANDIDATES = 100;

export interface ArtistSummary {
  id: number;
  name: string;
  pictureUrl: string;
  fans: number;
}

export interface ResolvedArtist {
  artistId: number;
  /** Canonical slug; redirect when the URL uses another one. */
  slug: string;
}

interface Deps {
  db: Db;
  deezer: DeezerClient;
  now: Date;
}

/** Deezer artist search, most fans first, without empty profiles. */
export async function searchArtists(deezer: DeezerClient, q: string, limit = 15): Promise<ArtistSummary[]> {
  const results = await deezer.searchArtists(q, limit);
  // Deezer's relevance order often puts homonymous tiny artists first.
  return results
    .filter((a) => a.nb_album > 0)
    .sort((a, b) => b.nb_fan - a.nb_fan)
    .map((a) => ({ id: a.id, name: a.name, pictureUrl: a.picture_medium, fans: a.nb_fan }));
}

/** The newest slug of an artist, or undefined if it has none yet. */
export async function canonicalSlug(db: Db, artistId: number): Promise<string | undefined> {
  const row = await db
    .select({ slug: artistSlugs.slug })
    .from(artistSlugs)
    .where(eq(artistSlugs.artistId, artistId))
    .orderBy(desc(artistSlugs.createdAt))
    .limit(1);
  return row[0]?.slug;
}

/**
 * Gives each artist a slug for its current name, in the order given. Callers
 * pass search results most-fans-first, so when homonyms appear together the
 * best known one gets the plain name ("nirvana") and the rest get "nirvana-2"...
 *
 * Claims are `INSERT ... ON CONFLICT DO NOTHING` on the slug primary key, so
 * concurrent requests can't hand one slug to two artists.
 */
export async function claimSlugs(
  db: Db,
  list: readonly { id: number; name: string }[],
  now: Date,
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  if (list.length === 0) return result;

  const owned = await db
    .select()
    .from(artistSlugs)
    .where(
      inArray(
        artistSlugs.artistId,
        list.map((a) => a.id),
      ),
    )
    .orderBy(desc(artistSlugs.createdAt));

  for (const artist of list) {
    if (result.has(artist.id)) continue;
    const base = slugify(artist.name);
    const mine = owned.filter((row) => row.artistId === artist.id);
    const latest = mine[0];
    if (latest && isCandidateOf(latest.slug, base)) {
      result.set(artist.id, latest.slug);
      continue;
    }
    // Renamed back to an older name: make that slug canonical again.
    const older = mine.find((row) => isCandidateOf(row.slug, base));
    if (older) {
      await db.update(artistSlugs).set({ createdAt: now.toISOString() }).where(eq(artistSlugs.slug, older.slug));
      result.set(artist.id, older.slug);
      continue;
    }
    result.set(artist.id, await claimOne(db, artist.id, base, now));
  }
  return result;
}

async function claimOne(db: Db, artistId: number, base: string, now: Date): Promise<string> {
  for (let n = 1; n <= MAX_CANDIDATES; n++) {
    const slug = candidate(base, n);
    const inserted = await db
      .insert(artistSlugs)
      .values({ slug, artistId, createdAt: now.toISOString() })
      .onConflictDoNothing()
      .returning({ slug: artistSlugs.slug });
    if (inserted.length > 0) return slug;
    // Taken. By us (a concurrent request for the same artist) is fine too.
    const owner = await db
      .select({ artistId: artistSlugs.artistId })
      .from(artistSlugs)
      .where(and(eq(artistSlugs.slug, slug), eq(artistSlugs.artistId, artistId)))
      .limit(1);
    if (owner.length > 0) return slug;
  }
  throw new Error(`No free slug for "${base}" after ${MAX_CANDIDATES} tries`);
}

/**
 * Turns the artist part of a URL into an artist. Accepts:
 * - a slug we know ("soda-stereo", or an old one after a rename);
 * - a Deezer id, from links made before slugs existed ("4345");
 * - a slug nobody has claimed yet, typed by hand: we search Deezer for it,
 *   claim slugs for the results and look again.
 */
export async function resolveArtist(deps: Deps, ref: string): Promise<ResolvedArtist | null> {
  const { db, deezer, now } = deps;
  const bySlug = await lookupSlug(db, ref);
  if (bySlug) return bySlug;

  if (/^\d+$/.test(ref)) {
    const artistId = Number(ref);
    const existing = await canonicalSlug(db, artistId);
    if (existing) return { artistId, slug: existing };
    const name =
      (await db.query.artists.findFirst({ where: eq(artists.id, artistId), columns: { name: true } }))?.name ??
      (await deezer.getArtist(artistId))?.name;
    if (!name) return null;
    const slugs = await claimSlugs(db, [{ id: artistId, name }], now);
    return { artistId, slug: slugs.get(artistId)! };
  }

  const query = slugToQuery(ref);
  if (!query) return null;
  const results = await searchArtists(deezer, query);
  await claimSlugs(db, results, now);
  return lookupSlug(db, ref);
}

async function lookupSlug(db: Db, slug: string): Promise<ResolvedArtist | null> {
  const row = await db.query.artistSlugs.findFirst({ where: eq(artistSlugs.slug, slug) });
  if (!row) return null;
  return { artistId: row.artistId, slug: (await canonicalSlug(db, row.artistId)) ?? row.slug };
}

export interface ArtistProfile {
  id: number;
  slug: string;
  name: string;
  pictureUrl: string;
}

/** Name and picture for share previews; Deezer is asked only for artists we haven't imported. */
export async function artistProfile(deps: Deps, ref: string): Promise<ArtistProfile | null> {
  const resolved = await resolveArtist(deps, ref);
  if (!resolved) return null;
  const stored = await deps.db.query.artists.findFirst({ where: eq(artists.id, resolved.artistId) });
  if (stored) return { id: stored.id, slug: resolved.slug, name: stored.name, pictureUrl: stored.pictureUrl };
  const remote = await deps.deezer.getArtist(resolved.artistId);
  if (!remote) return null;
  return {
    id: remote.id,
    slug: resolved.slug,
    name: remote.name,
    pictureUrl: remote.picture_xl ?? remote.picture_medium,
  };
}
