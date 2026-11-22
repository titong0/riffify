import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { z } from "zod";
import GameWrapper from "../components/Game-thingies/GameWrapper";
import { ArtistLink } from "../components/common/ArtistLink";
import BgImage from "../components/common/BgImage";
import Preparing from "../components/common/Preparing";
import SearchBar from "../components/common/SearchBar";
import { t } from "../i18n";
import { artistPool, type Mode } from "../lib/pool";
import { trpc } from "../lib/trpc";

/**
 * /artist/soda-stereo (top songs) and /artist/soda-stereo/all.
 *
 * The loader turns the slug into an artist id, then redirects to the canonical
 * URL when the link used an old slug, a Deezer id (links made before slugs) or
 * the old `?mode=all` query.
 */
export const Route = createFileRoute("/artist/$slug/{-$mode}")({
  validateSearch: z.object({ mode: z.enum(["top", "all"]).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ legacyMode: search.mode }),
  loader: async ({ context: { queryClient, trpc }, params, deps }) => {
    if (params.mode !== undefined && params.mode !== "all" && params.mode !== "top") throw notFound();
    const mode: Mode = (deps.legacyMode ?? params.mode) === "all" ? "all" : "top";

    const artist = await queryClient.ensureQueryData({
      ...trpc.artist.resolve.queryOptions({ ref: params.slug }),
      staleTime: Infinity,
    });
    if (!artist) throw notFound();

    const canonicalMode = mode === "all" ? "all" : undefined;
    if (artist.slug !== params.slug || params.mode !== canonicalMode || deps.legacyMode) {
      throw redirect({
        to: "/artist/$slug/{-$mode}",
        params: { slug: artist.slug, mode: canonicalMode },
        search: {},
        replace: true,
      });
    }

    const pool = artistPool(artist.artistId, mode);
    await queryClient.ensureQueryData(trpc.puzzle.today.queryOptions({ pool }));
    return { pool, slug: artist.slug };
  },
  component: ArtistPage,
  notFoundComponent: ArtistNotFound,
});

function ArtistPage() {
  const { pool, slug } = Route.useLoaderData();
  const { data } = useSuspenseQuery({
    ...trpc.puzzle.today.queryOptions({ pool }),
    // While the catalog is being imported, poll until it is ready.
    refetchInterval: (query) => (query.state.data?.status === "preparing" ? 1500 : false),
  });

  if (data.status === "preparing") return <Preparing />;

  return (
    <>
      <title>{t.artist.pageTitle(data.artist.name)}</title>
      <header className="flex flex-col items-center w-full max-w-lg gap-3 px-3 pt-5 pb-1 mx-auto">
        {/* The name shrinks and wraps (two lines at most); the heading stays beside it. */}
        <div className="flex items-center justify-center w-full gap-2 text-lg leading-snug sm:text-2xl">
          <SearchBar artistName={data.artist.name} />
          <span className="shrink-0">{t.artist.heading}</span>
        </div>
        <ModeSwitch slug={slug} mode={pool.mode} />
      </header>
      <BgImage url={data.artist.pictureUrl} />
      {/* Keyed by artist too: going from one artist to another must start a fresh game. */}
      <GameWrapper key={`${pool.artistId}-${pool.mode}-${data.date}`} puzzle={data} />
    </>
  );
}

function ModeSwitch({ slug, mode }: { slug: string; mode: Mode }) {
  const options: { value: Mode; label: string }[] = [
    { value: "top", label: t.artist.modes.top },
    { value: "all", label: t.artist.modes.all },
  ];
  return (
    <div className="flex flex-wrap justify-center gap-2 text-xs sm:text-sm">
      {options.map((option) => (
        <ArtistLink
          key={option.value}
          slug={slug}
          mode={option.value}
          className={`px-3 py-1 border rounded-full whitespace-nowrap ${
            option.value === mode ? "bg-ink text-surface border-ink" : "border-current opacity-70 hover:opacity-100"
          }`}
        >
          {option.label}
        </ArtistLink>
      ))}
    </div>
  );
}

function ArtistNotFound() {
  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold">{t.artist.notFoundTitle}</h2>
      <p>{t.artist.notFoundBody}</p>
      <Link to="/" className="px-6 py-2 border rounded-box border-current">
        {t.common.goHome}
      </Link>
    </div>
  );
}
