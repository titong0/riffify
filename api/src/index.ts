import { trpcServer } from "@hono/trpc-server";
import { Hono } from "hono";
import type { Db } from "./db/client";
import { createDb } from "./db/connect";
import { createDeezerClient, type DeezerClient } from "./deezer/client";
import { audioRoutes } from "./routes/audio";
import { ogRoutes } from "./routes/og";
import type { Context } from "./trpc/init";
import { appRouter } from "./trpc/router";

type AppEnv = { Bindings: Env; Variables: { db: Db; deezer: DeezerClient } };

const app = new Hono<AppEnv>().basePath("/api");

// Per-request dependencies, shared by tRPC and plain routes.
app.use("*", async (c, next) => {
  c.set("db", createDb(c.env.DB));
  c.set("deezer", createDeezerClient());
  await next();
});

app.get("/health", (c) => c.json({ ok: true }));

app.route("/audio", audioRoutes);
app.route("/", ogRoutes);

app.use(
  "/trpc/*",
  trpcServer({
    endpoint: "/api/trpc",
    router: appRouter,
    createContext: (_opts, c): Context => ({
      db: c.get("db"),
      deezer: c.get("deezer"),
      ai: c.env.AI ?? null,
      waitUntil: (promise) => c.executionCtx.waitUntil(promise),
      now: new Date(),
    }),
    onError: ({ error, path }) => {
      if (error.code === "INTERNAL_SERVER_ERROR") console.error(`tRPC ${path ?? "?"} failed`, error);
    },
  }),
);

export default app;
