import { describe, expect, it } from "vitest";
import { buildCatalog, groupSongs, isrcYear, type AlbumTrack } from "./build";
import { titleKey } from "./normalize";

const studio = { id: 1, title: "Studio Album", record_type: "album", cover_medium: "studio.jpg", release_date: "1990-01-01" };
const live = { id: 2, title: "Live Album", record_type: "album", cover_medium: "live.jpg", release_date: "1997-01-01" };
const hits = { id: 3, title: "Greatest Hits", record_type: "compile", cover_medium: "hits.jpg", release_date: "2007-01-01" };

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
  album: studio,
  ...extra,
});

const catalog = (tracks: AlbumTrack[], picks?: Map<number, number>) =>
  buildCatalog(99, groupSongs(99, tracks), new Set(), new Set(), { picks });

describe("groupSongs", () => {
  it("keeps one entry per recording: copies on compilations share the ISRC", () => {
    const original = track("Song", 100, { isrc: "ARF019000001" });
    const copy = track("Song", 300, { isrc: "ARF019000001", album: hits });
    const onStage = track("Song", 999, { isrc: "ARF019700001", album: live });
    const [group] = groupSongs(99, [original, copy, onStage]);
    expect(group!.recordings.map((r) => r.id).sort()).toEqual([original.id, onStage.id].sort());
    expect(group!.trackIds).toEqual(new Set([original.id, copy.id, onStage.id]));
  });

  it("represents a recording by its earliest real release, not the most played copy", () => {
    const original = track("Song", 100, { isrc: "ARF018600001" });
    const hitsCopy = track("Song", 900, { isrc: "ARF018600001", album: { ...hits, record_type: "album" } });
    const [group] = groupSongs(99, [hitsCopy, original]);
    expect(group!.recordings[0]).toMatchObject({ id: original.id, bestRank: 900 });
    expect(group!.recordings[0]!.appearsOn.map((a) => a.title)).toEqual(["Studio Album", "Greatest Hits"]);
  });

  it("merges two spellings of the same recording", () => {
    const a = track("Te Para 3", 10, { isrc: "ARF019600765" });
    const b = track("Té Para Tres", 5, { isrc: "ARF019600765", album: hits });
    expect(groupSongs(99, [a, b])).toHaveLength(1);
  });

  it("drops medleys, unplayable tracks and other artists", () => {
    const groups = groupSongs(99, [
      track("Song A / Song B", 1),
      track("No Preview", 1, { preview: "" }),
      track("Guest", 1, { artist: { id: 5 } }),
      track("Blocked", 1, { readable: false }),
    ]);
    expect(groups).toEqual([]);
  });
});

describe("buildCatalog", () => {
  it("defaults to the most popular original, preferring real releases over compilations", () => {
    const original = track("Song", 100, { isrc: "A" });
    const onHits = track("Song", 300, { isrc: "B", album: hits });
    const onStage = track("Song (Live)", 999, { isrc: "C", album: live });
    const rows = catalog([original, onHits, onStage]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: original.id, title: "Song", rank: 999 });
  });

  it("keeps songs that only exist live or as a remix", () => {
    const rows = catalog([track("Only Live (En Vivo)", 10), track("Club Track (Remix)", 5)]);
    expect(rows.map((r) => r.title).sort()).toEqual(["Club Track", "Only Live"]);
  });

  it("uses the model's pick when there is one", () => {
    const a = track("Song", 100, { isrc: "A" });
    const b = track("Song", 50, { isrc: "B", album: live });
    const groups = groupSongs(99, [a, b]);
    const bIndex = groups[0]!.recordings.findIndex((r) => r.id === b.id);
    const rows = buildCatalog(99, groups, new Set(), new Set(), { picks: new Map([[0, bIndex]]) });
    expect(rows[0]!.id).toBe(b.id);
  });

  it("keeps the answer of a game in progress even when the pick changed", () => {
    const a = track("Song", 100, { isrc: "A" });
    const copy = track("Song", 1, { isrc: "A", album: hits });
    const rows = buildCatalog(99, groupSongs(99, [a, copy]), new Set(), new Set(), {
      pinned: new Map([[copy.id, copy]]),
    });
    expect(rows[0]!.id).toBe(copy.id);
  });

  it("marks top songs by id or by title", () => {
    const a = track("Hit", 10);
    const b = track("Other Hit", 5);
    const c = track("Deep Cut", 1);
    const rows = buildCatalog(99, groupSongs(99, [a, b, c]), new Set([a.id]), new Set([titleKey("Other Hit")]));
    expect(Object.fromEntries(rows.map((r) => [r.title, r.isTop]))).toEqual({
      Hit: true,
      "Other Hit": true,
      "Deep Cut": false,
    });
  });
});

describe("isrcYear", () => {
  it("reads the two-digit year", () => {
    expect(isrcYear("ARF039600767")).toBe(1996);
    expect(isrcYear("ARF101700024")).toBe(2017);
    expect(isrcYear(undefined)).toBeNull();
    expect(isrcYear("short")).toBeNull();
  });
});

describe("groupSongs variants", () => {
  it("attaches unbracketed remixes to the song with the plain name", () => {
    const song = track("Lo Que Sangra", 10, { isrc: "X1" });
    const remix = track("Lo Que Sangra Versión Remix", 5, { isrc: "X2" });
    const loneRemix = track("Only Exists Remix", 5, { isrc: "X3" });
    const groups = groupSongs(99, [song, remix, loneRemix]);
    expect(groups).toHaveLength(2);
    expect(groups.find((g) => g.trackIds.has(song.id))!.trackIds.has(remix.id)).toBe(true);
  });
});
