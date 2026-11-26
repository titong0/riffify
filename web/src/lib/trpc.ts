import { QueryClient } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink, TRPCClientError } from "@trpc/client";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { AppRouter } from "api/router";
import { t } from "../i18n";

/**
 * The client <-> API bridge. Everything is typed from `AppRouter`; nothing in
 * the web app redeclares API shapes by hand.
 *
 * - `trpc.x.y.queryOptions(input)` / `.mutationOptions()` feed TanStack Query
 *   hooks and `queryClient.ensureQueryData` in route loaders.
 * - `trpc` + `queryClient` also live in the router context (see router.tsx),
 *   so loaders never import globals.
 */

export function isTRPCClientError(error: unknown): error is TRPCClientError<AppRouter> {
  return error instanceof TRPCClientError;
}

/** 4xx errors (bad input, not found) will not succeed on retry. */
function isClientError(error: unknown) {
  if (!isTRPCClientError(error)) return false;
  const status = error.data?.httpStatus;
  return typeof status === "number" && status >= 400 && status < 500;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (failureCount, error) => !isClientError(error) && failureCount < 2,
    },
  },
});

export const trpcClient = createTRPCClient<AppRouter>({
  // Queries fired in the same tick (e.g. by several loaders) share one request.
  links: [httpBatchLink({ url: "/api/trpc" })],
});

export const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });
export type TRPC = typeof trpc;

export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

export type Pool = RouterInputs["puzzle"]["today"]["pool"];
export type Puzzle = Extract<RouterOutputs["puzzle"]["today"], { status: "ready" }>;
export type SongOption = Puzzle["options"][number];
export type BurstSession = Extract<RouterOutputs["burst"]["start"], { status: "ready" }>;
export type Reveal = NonNullable<RouterOutputs["puzzle"]["guess"]["reveal"]>;
export type ArtistResult = RouterOutputs["search"]["artists"][number];

/**
 * User-facing message for any error coming out of a query or mutation. Server
 * messages are for logs and developers; users get copy in the site's language,
 * picked by tRPC error code.
 */
export function errorMessage(error: unknown): string {
  if (!isTRPCClientError(error)) return t.errors.generic;
  // No `data` means the request never got a tRPC response (offline, DNS, 502…).
  if (!error.data) return t.errors.network;
  switch (error.data.code) {
    case "NOT_FOUND":
      return t.errors.notFound;
    case "BAD_REQUEST":
      return t.errors.badRequest;
    default:
      return t.errors.generic;
  }
}
