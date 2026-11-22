import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import Nav from "../components/common/Nav";
import Spinner from "../components/common/Spinner";
import type { TRPC } from "../lib/trpc";

/** Available to every route's `beforeLoad` / `loader` as `context`. */
export interface RouterContext {
  queryClient: QueryClient;
  trpc: TRPC;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <Nav />
      <Outlet />
      <Spinner />
    </>
  ),
});
