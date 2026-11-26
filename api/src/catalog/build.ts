import type { DeezerAlbum, DeezerTrack } from "../deezer/schemas";
import type { NewTrackRow } from "../db/schema";
import { baseTitle, isVariant, titleKey, variantStem } from "./normalize";

export type AlbumTrack = DeezerTrack & { album: DeezerAlbum };

/**
 * A distinct recording, represented by its copy on the earliest real release
 * (the studio album rather than the greatest-hits album that reuses it).
 */
export type Recording = AlbumTrack & {
  /** Every release with this recording (same ISRC), earliest first. */
  appearsOn: AlbumTrack["album"][];
  /** Popularity of the most played copy. */
  bestRank: number;
};

/** One song and every recording Deezer has of it. */
export interface SongGroup {
  key: string;
  /** Distinct recordings, default choice first. */
  recordings: Recording[];
  /** Every track id in the group, copies included. */
  trackIds: Set<number>;
}

/** Recording year from an ISRC (CC-XXX-YY-NNNNN). Often closer to the truth than reissue dates. */
export function isrcYear(isrc: string | undefined): number | null {
  const yy = isrc?.length === 12 ? Number(isrc.slice(5, 7)) : NaN;
  if (!Number.isInteger(yy)) return null;
  return yy > 40 ? 1900 + yy : 2000 + yy;
}

const isMedley = (title: string) => /\s\/\s/.test(title);
const isCompilation = (track: AlbumTrack) => track.album.record_type === "compile";
const recordingId = (track: AlbumTrack) => track.isrc ?? `track:${track.id}`;

const releaseTime = (track: AlbumTrack) => Date.parse(track.album.release_date ?? "") || Number.MAX_SAFE_INTEGER;

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}

/** Copies of one recording: the earliest non-compilation release first. */
function copyOrder(track: AlbumTrack): number[] {
  return [isCompilation(track) ? 1 : 0, releaseTime(track), -track.rank];
}

function toRecording(copies: AlbumTrack[]): Recording {
  const sorted = [...copies].sort((a, b) => compare(copyOrder(a), copyOrder(b)));
  const byDate = [...copies].sort((a, b) => releaseTime(a) - releaseTime(b));
  return {
    ...sorted[0]!,
    appearsOn: [...new Map(byDate.map((t) => [t.album.id, t.album])).values()],
    bestRank: Math.max(...copies.map((t) => t.rank)),
  };
}

/** Default choice, lower first: originals before variants, real releases before compilations, then popularity. */
function preference(recording: Recording): number[] {
  return [
    isVariant(recording.title, recording.title_version) ? 1 : 0,
    recording.appearsOn.every((a) => a.record_type === "compile") ? 1 : 0,
    -recording.bestRank,
  ];
}

/**
 * Turns every track Deezer has for an artist into songs:
 * - drops tracks without a preview, by other artists, and medleys ("A / B"),
 * - groups versions of the same song by `titleKey`,
 * - merges groups that share a recording (same ISRC under two spellings),
 * - keeps one entry per distinct recording.
 * No song is dropped for being live or a remix: if that is all there is, it stays.
 */
export function groupSongs(artistId: number, albumTracks: AlbumTrack[]): SongGroup[] {
  const byKey = new Map<string, AlbumTrack[]>();
  for (const track of albumTracks) {
    if (!track.readable || !track.preview || track.artist.id !== artistId) continue;
    const title = track.title_short || track.title;
    if (isMedley(title)) continue;
    const key = titleKey(title);
    if (!key) continue;
    const list = byKey.get(key);
    if (list) list.push(track);
    else byKey.set(key, [track]);
  }

  // Union-find over title keys, joined by shared ISRCs.
  const parent = new Map<string, string>([...byKey.keys()].map((k) => [k, k]));
  const root = (k: string): string => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(k, r);
    return r;
  };
  const keyByIsrc = new Map<string, string>();
  for (const [key, tracks] of byKey) {
    for (const track of tracks) {
      if (!track.isrc) continue;
      const other = keyByIsrc.get(track.isrc);
      if (!other) keyByIsrc.set(track.isrc, key);
      else if (root(other) !== root(key)) parent.set(root(key), root(other));
    }
  }

  // A group with only variants ("Song Versión Remix") joins the song under its plain name.
  for (const [key, tracks] of byKey) {
    if (!tracks.every((t) => isVariant(t.title, t.title_version))) continue;
    const stem = variantStem(tracks[0]!.title_short || tracks[0]!.title);
    const target = stem ? titleKey(stem) : null;
    if (target && target !== key && byKey.has(target) && root(target) !== root(key)) parent.set(root(key), root(target));
  }

  const merged = new Map<string, AlbumTrack[]>();
  for (const [key, tracks] of byKey) {
    const r = root(key);
    merged.set(r, [...(merged.get(r) ?? []), ...tracks]);
  }

  const groups: SongGroup[] = [];
  for (const tracks of merged.values()) {
    const copies = new Map<string, AlbumTrack[]>();
    for (const track of tracks) {
      const id = recordingId(track);
      copies.set(id, [...(copies.get(id) ?? []), track]);
    }
    const recordings = [...copies.values()].map(toRecording).sort((a, b) => compare(preference(a), preference(b)));
    // The key of the preferred recording names the group (e.g. the spelling on the studio album).
    groups.push({
      key: titleKey(recordings[0]!.title_short || recordings[0]!.title),
      recordings,
      trackIds: new Set(tracks.map((t) => t.id)),
    });
  }
  return groups;
}

/** Song name as shown in the guess list, without "(feat. ...)" or album notes. */
function displayTitle(track: DeezerTrack): string {
  const short = track.title_short || track.title;
  return baseTitle(short) || short;
}

export interface CatalogChoices {
  /** Recording index per group index, chosen by the model. Missing groups use the default. */
  picks?: ReadonlyMap<number, number>;
  /** Track ids that must keep their exact row (answers of puzzles in progress). */
  pinned?: ReadonlyMap<number, AlbumTrack>;
}

/**
 * One playable row per song. Recordings are pre-sorted, so the default choice
 * is the first: the most popular original, preferably not from a compilation.
 */
export function buildCatalog(
  artistId: number,
  groups: SongGroup[],
  topTrackIds: ReadonlySet<number>,
  topTitleKeys: ReadonlySet<string>,
  choices: CatalogChoices = {},
): NewTrackRow[] {
  const rows = groups.map((group, i): NewTrackRow => {
    const pinnedId = [...(choices.pinned?.keys() ?? [])].find((id) => group.trackIds.has(id));
    const picked = group.recordings[choices.picks?.get(i) ?? 0] ?? group.recordings[0]!;
    const chosen = (pinnedId !== undefined && choices.pinned?.get(pinnedId)) || picked;
    return {
      id: chosen.id,
      artistId,
      title: displayTitle(chosen),
      titleKey: group.key,
      albumId: chosen.album.id,
      albumTitle: chosen.album.title,
      coverUrl: chosen.album.cover_medium,
      rank: Math.max(...group.recordings.map((r) => r.bestRank)),
      durationSec: chosen.duration,
      isTop:
        [...group.trackIds].some((id) => topTrackIds.has(id)) ||
        group.recordings.some((r) => topTitleKeys.has(titleKey(r.title_short || r.title))),
    };
  });
  return rows.sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
}
