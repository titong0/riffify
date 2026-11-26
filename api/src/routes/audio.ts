import { Hono } from "hono";
import { z } from "zod";
import type { Db } from "../db/client";
import type { DeezerClient } from "../deezer/client";
import { PuzzleDateSchema, utcDate } from "../puzzle/pool";
import { findRound } from "../puzzle/burst";
import { findPuzzle } from "../puzzle/service";

const ParamsSchema = z.object({
  artistId: z.coerce.number().int().positive(),
  mode: z.enum(["top", "all"]),
  date: PuzzleDateSchema,
});

/** Response headers worth passing through from Deezer's CDN. */
const FORWARDED_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges"];

/**
 * Streams a 30 s preview without telling the client which track it is. Lives
 * outside tRPC because it is binary and needs Range requests. Deezer preview
 * URLs are signed and expire, so a fresh one is fetched each time.
 */
async function streamPreview(deezer: DeezerClient, trackId: number, range: string | undefined): Promise<Response> {
  const track = await deezer.getTrack(trackId);
  if (!track?.preview) return new Response("Preview unavailable", { status: 502 });

  const upstream = await fetch(track.preview, range ? { headers: { range } } : undefined);
  if (!upstream.ok || !upstream.body) return new Response("Preview unavailable", { status: 502 });

  const headers = new Headers({ "cache-control": "private, max-age=3600" });
  for (const name of FORWARDED_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

export const audioRoutes = new Hono<{ Variables: { db: Db; deezer: DeezerClient } }>()
  /** Daily puzzle audio. */
  .get("/artist/:artistId/:mode/:date", async (c) => {
    const params = ParamsSchema.safeParse(c.req.param());
    if (!params.success || params.data.date > utcDate()) return c.notFound();
    const { artistId, mode, date } = params.data;

    const puzzle = await findPuzzle(c.var.db, { kind: "artist", artistId, mode }, date);
    if (!puzzle) return c.notFound();
    return streamPreview(c.var.deezer, puzzle.trackId, c.req.header("range"));
  })
  /** Burst mode audio. */
  .get("/round/:roundId", async (c) => {
    const round = await findRound(c.var.db, c.req.param("roundId"));
    if (!round) return c.notFound();
    return streamPreview(c.var.deezer, round.trackId, c.req.header("range"));
  });
