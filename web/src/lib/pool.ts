import type { Pool } from "./trpc";

export type Mode = "top" | "all";

export function artistPool(artistId: number, mode: Mode): Pool {
  return { kind: "artist", artistId, mode };
}

/** Stable key for per-pool data in localStorage. */
export function poolKey(pool: Pool): string {
  return `artist-${pool.artistId}-${pool.mode}`;
}
