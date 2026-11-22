import { cache as ogCache } from "@cf-wasm/og/workerd";
import { Hono } from "hono";
import { z } from "zod";
import { artistProfile } from "../artists/service";
import type { Db } from "../db/client";
import type { DeezerClient } from "../deezer/client";
import { renderArtistCard, toDataUrl } from "../og/card";

type Vars = { Variables: { db: Db; deezer: DeezerClient } };

const SlugSchema = z.string().trim().min(1).max(120);
const CardQuerySchema = z.object({
  brand: z.enum(["riffify", "sacala"]).catch("riffify"),
  mode: z.enum(["top", "all"]).catch("top"),
});

/**
 * Link previews for WhatsApp, X, etc. The web Pages Function asks `/meta` for
 * the artist's name to fill <meta> tags, and points og:image at `/og`.
 */
export const ogRoutes = new Hono<Vars>()
  .get("/meta/artist/:slug", async (c) => {
    const slug = SlugSchema.safeParse(c.req.param("slug"));
    if (!slug.success) return c.notFound();
    const profile = await artistProfile({ db: c.var.db, deezer: c.var.deezer, now: new Date() }, slug.data);
    if (!profile) return c.notFound();
    c.header("cache-control", "public, max-age=3600");
    return c.json(profile);
  })
  .get("/og/artist/:slug", async (c) => {
    const slug = SlugSchema.safeParse(c.req.param("slug"));
    if (!slug.success) return c.notFound();
    const { brand, mode } = CardQuerySchema.parse(c.req.query());

    // Rendering takes a few hundred ms of CPU; each card is rendered once per colo.
    const edgeCache = caches.default;
    const hit = await edgeCache.match(c.req.raw);
    if (hit) return hit;

    ogCache.setExecutionContext(c.executionCtx);
    const profile = await artistProfile({ db: c.var.db, deezer: c.var.deezer, now: new Date() }, slug.data);
    if (!profile) return c.notFound();
    // Deezer serves the same photo in smaller sizes; 500px is plenty for a 300px circle.
    const picture = await toDataUrl(profile.pictureUrl.replace(/\/\d+x\d+-/, "/500x500-"));
    const response = await renderArtistCard({ brand, mode, artistName: profile.name, picture });
    c.executionCtx.waitUntil(edgeCache.put(c.req.raw, response.clone()));
    return response;
  });
