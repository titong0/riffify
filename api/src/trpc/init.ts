import { initTRPC } from "@trpc/server";
import { z, ZodError } from "zod";
import type { Db } from "../db/client";
import type { AiRunner } from "../catalog/curate";
import type { DeezerClient } from "../deezer/client";

/**
 * Everything a procedure may use. Built per request in `src/index.ts`.
 * Deliberately free of Cloudflare global types, so the web app can import
 * `AppRouter` without pulling Workers types into the browser build.
 */
export interface Context {
  db: Db;
  deezer: DeezerClient;
  /** Workers AI, or null where the binding is missing. */
  ai: AiRunner | null;
  /** Keep work alive after the response (Workers `ctx.waitUntil`). */
  waitUntil: (promise: Promise<unknown>) => void;
  now: Date;
  [key: string]: unknown;
}

const t = initTRPC.context<Context>().create({
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        // Field-level validation errors, ready for forms on the client.
        zodError: error.cause instanceof ZodError ? z.flattenError(error.cause) : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const createCallerFactory = t.createCallerFactory;
