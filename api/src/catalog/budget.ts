import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { aiUsage } from "../db/schema";

/**
 * Workers AI gives 10,000 free neurons per UTC day (also on the Paid plan).
 * Curation stops a little before that, so it never costs money: what doesn't
 * fit waits for the next day with the rules' choice.
 */
export const DAILY_NEURON_BUDGET = 9_000;
/** Measured: 4.4 (Taylor Swift) to 7.9 (Grateful Dead) neurons per ambiguous song. */
const NEURONS_PER_SONG = 8;

const utcDay = (now: Date) => now.toISOString().slice(0, 10);

export function estimateNeurons(ambiguousSongs: number): number {
  return ambiguousSongs * NEURONS_PER_SONG;
}

export async function neuronsUsedToday(db: Db, now: Date): Promise<number> {
  const row = await db.query.aiUsage.findFirst({ where: eq(aiUsage.day, utcDay(now)) });
  return row?.neurons ?? 0;
}

/** Whether a curation of this many ambiguous songs still fits today's budget. */
export async function fitsBudget(db: Db, now: Date, ambiguousSongs: number): Promise<boolean> {
  return (await neuronsUsedToday(db, now)) + estimateNeurons(ambiguousSongs) <= DAILY_NEURON_BUDGET;
}

export async function recordNeurons(db: Db, now: Date, neurons: number, requests: number) {
  if (neurons <= 0 && requests <= 0) return;
  await db
    .insert(aiUsage)
    .values({ day: utcDay(now), neurons, requests })
    .onConflictDoUpdate({
      target: aiUsage.day,
      set: { neurons: sql`${aiUsage.neurons} + ${neurons}`, requests: sql`${aiUsage.requests} + ${requests}` },
    });
}
