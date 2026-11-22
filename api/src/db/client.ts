import type { DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "./schema";

export type Db = DrizzleD1Database<typeof schema>;

/** D1 allows at most 100 bound parameters per statement. */
export const D1_MAX_PARAMS = 100;

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
