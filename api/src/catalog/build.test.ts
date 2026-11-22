import { describe, expect, it } from "vitest";
import { buildCatalog, type AlbumTrack } from "./build";
import { titleKey } from "./normalize";

const album = { id: 1, title: "Album", record_type: "album", cover_medium: "cover.jpg" };
let nextId = 1;
const track = (title: string, rank: number, extra: Partial<AlbumTrack> = {}): AlbumTrack => ({
  id: nextId++,
  readable: true,
  title,
  title_short: title.replace(/\s*\(.*\)$/, ""),
  title_version: title.match(/\(.*\)$/)?.[0] ?? "",
  duration: 200,
  rank,
  preview: "https://preview",
  artist: { id: 99 },
  album,
  ...extra,
});

describe("buildCatalog", () => {
  it("keeps one row per song, preferring the most popular original", () => {
    const original = track("Song", 100);
    const remaster = track("Song (Remastered)", 300);
    const live = track("Song (Live)", 999);
    const rows = buildCatalog(99, [original, remaster, live], new Set(), new Set());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: remaster.id, title: "Song" });
  });

  it("drops songs that only exist as variants", () => {
    const rows = buildCatalog(99, [track("Only Live (En Vivo)", 10)], new Set(), new Set());
    expect(rows).toEqual([]);
  });

  it("drops unplayable tracks and other artists", () => {
    const rows = buildCatalog(
      99,
      [track("No Preview", 1, { preview: "" }), track("Guest", 1, { artist: { id: 5 } }), track("Blocked", 1, { readable: false })],
      new Set(),
      new Set(),
    );
    expect(rows).toEqual([]);
  });

  it("marks top songs by id or by title", () => {
    const a = track("Hit", 10);
    const b = track("Other Hit", 5);
    const c = track("Deep Cut", 1);
    const rows = buildCatalog(99, [a, b, c], new Set([a.id]), new Set([titleKey("Other Hit")]));
    expect(Object.fromEntries(rows.map((r) => [r.title, r.isTop]))).toEqual({
      Hit: true,
      "Other Hit": true,
      "Deep Cut": false,
    });
  });
});
