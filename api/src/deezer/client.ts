import { z } from "zod";
import {
  DeezerAlbumSchema,
  DeezerArtistSchema,
  DeezerTrackSchema,
  page,
  type DeezerAlbum,
  type DeezerArtist,
  type DeezerTrack,
} from "./schemas";

const BASE_URL = "https://api.deezer.com";
/** Deezer answers errors with HTTP 200 and an `error` object. */
const DeezerErrorSchema = z.object({
  error: z.object({ code: z.number(), message: z.string().optional(), type: z.string().optional() }),
});
const QUOTA_EXCEEDED = 4;
const NOT_FOUND = 800;

export class DeezerError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "DeezerError";
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Thin, validated Deezer API client. Retries only what is worth retrying:
 * network errors, 5xx and Deezer's "quota exceeded" (50 requests / 5 s per
 * IP; Workers share egress IPs, so production hits it even when we don't).
 */
export function createDeezerClient(fetchImpl: FetchLike = fetch, maxRetries = 4) {
  async function get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T> | null> {
    let lastError: unknown;
    let backoff = 0;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) await sleep(backoff);
      let json: unknown;
      try {
        const res = await fetchImpl(`${BASE_URL}${path}`, { headers: { accept: "application/json" } });
        if (res.status >= 500 || res.status === 429) {
          lastError = new DeezerError(`HTTP ${res.status} for ${path}`);
          backoff = 250 * 2 ** attempt + Math.random() * 250;
          continue;
        }
        if (!res.ok) throw new DeezerError(`HTTP ${res.status} for ${path}`);
        json = await res.json();
      } catch (error) {
        if (error instanceof DeezerError) throw error;
        lastError = error;
        backoff = 250 * 2 ** attempt + Math.random() * 250;
        continue;
      }
      const deezerError = DeezerErrorSchema.safeParse(json);
      if (deezerError.success) {
        const { code, message } = deezerError.data.error;
        if (code === NOT_FOUND) return null;
        if (code === QUOTA_EXCEEDED) {
          lastError = new DeezerError(`quota exceeded for ${path}`, code);
          // The quota is per 5 s window and egress IPs are shared, so wait for the window to roll.
          backoff = 1_000 * (attempt + 1) + Math.random() * 1_000;
          continue;
        }
        throw new DeezerError(`Deezer error ${code} for ${path}: ${message ?? "unknown"}`, code);
      }
      return schema.parse(json);
    }
    throw lastError instanceof Error ? lastError : new DeezerError(`giving up on ${path}`);
  }

  /** Follows Deezer's `index` pagination up to `max` items. */
  async function getAll<T extends z.ZodType>(path: string, item: T, max: number): Promise<z.infer<T>[]> {
    const items: z.infer<T>[] = [];
    const sep = path.includes("?") ? "&" : "?";
    while (items.length < max) {
      const res = await get(`${path}${sep}limit=100&index=${items.length}`, page(item));
      if (!res || res.data.length === 0) break;
      items.push(...res.data);
      if (!res.next) break;
    }
    return items.slice(0, max);
  }

  return {
    async searchArtists(query: string, limit = 10): Promise<DeezerArtist[]> {
      const res = await get(
        `/search/artist?q=${encodeURIComponent(query)}&limit=${limit}`,
        page(DeezerArtistSchema),
      );
      return res?.data ?? [];
    },
    getArtist: (id: number): Promise<DeezerArtist | null> => get(`/artist/${id}`, DeezerArtistSchema),
    async getTopTracks(artistId: number, limit = 50): Promise<DeezerTrack[]> {
      const res = await get(`/artist/${artistId}/top?limit=${limit}`, page(DeezerTrackSchema));
      return res?.data ?? [];
    },
    getAlbums: (artistId: number, max = 300): Promise<DeezerAlbum[]> =>
      getAll(`/artist/${artistId}/albums`, DeezerAlbumSchema, max),
    getAlbumTracks: (albumId: number): Promise<DeezerTrack[]> =>
      getAll(`/album/${albumId}/tracks`, DeezerTrackSchema, 500),
    getTrack: (id: number): Promise<DeezerTrack | null> => get(`/track/${id}`, DeezerTrackSchema),
  };
}

export type DeezerClient = ReturnType<typeof createDeezerClient>;
