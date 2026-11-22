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
 * Canonical songs per artist (one row per distinct song after removing live
 * versions, remixes and duplicates). `id` is the Deezer track id of the
 * version we play.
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
 */
export const ingestions = sqliteTable("ingestions", {
  artistId: integer("artist_id").primaryKey(),
  status: text("status", { enum: ["running", "ready", "failed"] }).notNull(),
  attempts: integer("attempts").notNull().default(1),
  error: text("error"),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
});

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
