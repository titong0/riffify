import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Artists we have ingested. `id` is the Deezer artist id. */
export const artists = sqliteTable("artists", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  pictureUrl: text("picture_url").notNull(),
  fans: integer("fans").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});

/**
 * Canonical songs per artist: one row per distinct song, built by
 * `catalog/build.ts`. `id` is the Deezer track id of the version we play,
 * normally the original studio recording; songs that only exist live or as a
 * remix keep that version.
 */
export const tracks = sqliteTable(
  "tracks",
  {
    id: integer("id").primaryKey(),
    artistId: integer("artist_id")
      .notNull()
      .references(() => artists.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    titleKey: text("title_key").notNull(),
    albumId: integer("album_id").notNull(),
    albumTitle: text("album_title").notNull(),
    coverUrl: text("cover_url").notNull(),
    rank: integer("rank").notNull(),
    durationSec: integer("duration_sec").notNull(),
    isTop: integer("is_top", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("tracks_artist_idx").on(t.artistId, t.isTop)],
);

/**
 * Catalog import state per artist. Doubles as a lock: whoever inserts or
 * re-claims the row runs the import; everyone else waits for `ready`.
 *
 * Ready catalogs are re-checked in the background (see `maybeRefresh` in
 * `catalog/ingest.ts`):
 * `checkedAt` is when Deezer was last compared with `fingerprint` (a hash of
 * the artist's release ids), and also serves as the refresh lock.
 */
export const ingestions = sqliteTable("ingestions", {
  artistId: integer("artist_id").primaryKey(),
  status: text("status", { enum: ["running", "ready", "failed"] }).notNull(),
  attempts: integer("attempts").notNull().default(1),
  error: text("error"),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  checkedAt: text("checked_at"),
  fingerprint: text("fingerprint"),
  /** Bumped in code when the catalog rules change, so old catalogs get rebuilt. */
  catalogVersion: integer("catalog_version").notNull().default(0),
  /** How versions were chosen: "ai", or "rules" when the model failed and should be retried. */
  curation: text("curation", { enum: ["ai", "rules"] }),
});

/**
 * Burst mode rounds: one random song each, played back to back. The id is
 * random and the track stays on the server, like a daily puzzle's answer.
 * Old rows are pruned as new rounds are created.
 */
export const burstRounds = sqliteTable(
  "burst_rounds",
  {
    id: text("id").primaryKey(),
    artistId: integer("artist_id").notNull(),
    mode: text("mode", { enum: ["top", "all"] }).notNull(),
    trackId: integer("track_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("burst_rounds_created_idx").on(t.createdAt)],
);

/**
 * URL names for artists ("soda-stereo"). The slug is the primary key, so two
 * artists can never claim the same one; homonyms get "virus-2", "virus-3".
 * Rows are never deleted: when an artist is renamed it claims a new slug and
 * the old one keeps redirecting. The canonical slug is the newest row.
 * No foreign key: slugs are claimed from search results, before an artist is
 * imported.
 */
export const artistSlugs = sqliteTable(
  "artist_slugs",
  {
    slug: text("slug").primaryKey(),
    artistId: integer("artist_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("artist_slugs_artist_idx").on(t.artistId)],
);

/** One puzzle per pool per UTC day. The primary key makes creation idempotent. */
export const puzzles = sqliteTable(
  "puzzles",
  {
    poolId: text("pool_id").notNull(),
    date: text("date").notNull(),
    trackId: integer("track_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.poolId, t.date] })],
);

export type TrackRow = typeof tracks.$inferSelect;
export type NewTrackRow = typeof tracks.$inferInsert;
