/**
 * Imports popular artists ahead of time, through the public API, exactly as a
 * first visitor would: search (which also claims the URL slug), then open
 * today's puzzle and wait until the catalog import finishes.
 *
 *   pnpm seed --dry-run                      # show which Deezer artist each name maps to
 *   pnpm seed --url https://riffify.pages.dev
 *   pnpm seed --list argentina --concurrency 2
 *
 * Default URL is the local Riffify dev server.
 */
import { createTRPCClient, httpLink } from "@trpc/client";
import type { AppRouter } from "api/router";
import { parseArgs } from "node:util";
import { ARGENTINA, INTERNATIONAL_ROCK, type SeedArtist } from "./artists.ts";

const LISTS: Record<string, SeedArtist[]> = { argentina: ARGENTINA, rock: INTERNATIONAL_ROCK };

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://127.0.0.1:5190" },
    list: { type: "string", default: "all" },
    concurrency: { type: "string", default: "2" },
    "dry-run": { type: "boolean", default: false },
  },
});

const lists = values.list === "all" ? Object.values(LISTS) : [LISTS[values.list]];
if (lists.some((list) => !list)) throw new Error(`--list must be one of: all, ${Object.keys(LISTS).join(", ")}`);
const artists = lists.flat() as SeedArtist[];
const concurrency = Math.max(1, Number(values.concurrency) || 1);
const dryRun = values["dry-run"];

const api = createTRPCClient<AppRouter>({
  links: [httpLink({ url: new URL("/api/trpc", values.url).href })],
});

const POLL_MS = 2000;
const TIMEOUT_MS = 120_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const fold = (text: string) =>
  text.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

type Outcome =
  | { status: "ready" | "dry-run"; seed: SeedArtist; match: string; slug: string; ms: number; options?: number }
  | { status: "not-found" | "failed" | "timeout"; seed: SeedArtist; error?: string; ms: number };

async function seedOne(seed: SeedArtist): Promise<Outcome> {
  const started = Date.now();
  const elapsed = () => Date.now() - started;
  try {
    const results = await api.search.artists.query({ q: seed.name });
    // Pinned id first, then an exact name match (most fans), then the top result.
    const match =
      (seed.id ? results.find((a) => a.id === seed.id) : undefined) ??
      results.find((a) => fold(a.name) === fold(seed.name)) ??
      results[0];
    if (!match || (seed.id && match.id !== seed.id)) {
      return { status: "not-found", seed, ms: elapsed() };
    }
    const label = `${match.name} (id ${match.id}, ${match.fans.toLocaleString("en")} fans)`;
    if (dryRun) return { status: "dry-run", seed, match: label, slug: match.slug, ms: elapsed() };

    const pool = { kind: "artist" as const, artistId: match.id, mode: "top" as const };
    while (elapsed() < TIMEOUT_MS) {
      const today = await api.puzzle.today.query({ pool });
      if (today.status === "ready") {
        return { status: "ready", seed, match: label, slug: match.slug, ms: elapsed(), options: today.options.length };
      }
      await sleep(POLL_MS);
    }
    return { status: "timeout", seed, ms: elapsed() };
  } catch (error) {
    return { status: "failed", seed, error: error instanceof Error ? error.message : String(error), ms: elapsed() };
  }
}

function report(o: Outcome) {
  const secs = `${(o.ms / 1000).toFixed(1)}s`;
  switch (o.status) {
    case "ready":
      return console.log(`ok       ${o.seed.name} → /artist/${o.slug} · ${o.match} · ${o.options} songs · ${secs}`);
    case "dry-run":
      return console.log(`match    ${o.seed.name} → /artist/${o.slug} · ${o.match}`);
    default:
      return console.log(`${o.status.padEnd(8)} ${o.seed.name}${o.error ? ` · ${o.error}` : ""} · ${secs}`);
  }
}

console.log(`${dryRun ? "Dry run" : "Seeding"} ${artists.length} artists against ${values.url} (concurrency ${concurrency})`);
const outcomes: Outcome[] = [];
const queue = [...artists];
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const outcome = await seedOne(next);
      report(outcome);
      outcomes.push(outcome);
    }
  }),
);

const problems = outcomes.filter((o) => o.status !== "ready" && o.status !== "dry-run");
console.log(`\nDone: ${outcomes.length - problems.length} ok, ${problems.length} with problems.`);
for (const o of problems) console.log(`  ${o.status}: ${o.seed.name}`);
process.exitCode = problems.length ? 1 : 0;
