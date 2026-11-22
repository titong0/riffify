import { drizzle } from "drizzle-orm/d1";
import type { Db } from "./client";
import * as schema from "./schema";

/** Kept apart from `client.ts`: it is the only DB file that needs Workers types. */
export function createDb(d1: D1Database): Db {
  return drizzle(d1, { schema });
}
