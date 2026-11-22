import type { DeezerAlbum, DeezerTrack } from "../deezer/schemas";
import type { NewTrackRow } from "../db/schema";
import { baseTitle, isVariant, titleKey } from "./normalize";

/** Song name as shown in the guess list, without "(feat. ...)" or album notes. */
function displayTitle(track: DeezerTrack): string {
  const short = track.title_short || track.title;
  return baseTitle(short) || short;
}

export type AlbumTrack = DeezerTrack & { album: DeezerAlbum };

/** Release types we take songs from. Compilations only repeat songs. */
export const INCLUDED_RECORD_TYPES = new Set(["album", "ep", "single"]);

/**
 * Turns every track Deezer has for an artist into one playable row per song:
 * - drops tracks without a preview or by other artists,
 * - groups versions of the same song by `titleKey`,
 * - drops songs that only exist as variants (live, remix, demo...),
 * - keeps the most popular original version,
 * - marks songs that appear in the artist's top tracks.
 */
export function buildCatalog(
  artistId: number,
  albumTracks: AlbumTrack[],
  topTrackIds: ReadonlySet<number>,
  topTitleKeys: ReadonlySet<string>,
): NewTrackRow[] {
  const groups = new Map<string, AlbumTrack[]>();
  for (const track of albumTracks) {
    if (!track.readable || !track.preview || track.artist.id !== artistId) continue;
    const key = titleKey(track.title_short || track.title);
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.push(track);
    else groups.set(key, [track]);
  }

  const rows: NewTrackRow[] = [];
  for (const [key, group] of groups) {
    const originals = group.filter((t) => !isVariant(t.title, t.title_version));
    if (originals.length === 0) continue;
    const best = originals.reduce((a, b) => (b.rank > a.rank ? b : a));
    rows.push({
      id: best.id,
      artistId,
      title: displayTitle(best),
      titleKey: key,
      albumId: best.album.id,
      albumTitle: best.album.title,
      coverUrl: best.album.cover_medium,
      rank: best.rank,
      durationSec: best.duration,
      isTop: group.some((t) => topTrackIds.has(t.id)) || topTitleKeys.has(key),
    });
  }
  return rows.sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
}
