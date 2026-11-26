import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import Burst from "../components/Burst";
import { ArtistNotFound } from "../components/common/ArtistNotFound";
import BgImage from "../components/common/BgImage";
import { ModeSwitch } from "../components/common/ModeSwitch";
import Preparing from "../components/common/Preparing";
import SearchBar from "../components/common/SearchBar";
import { t } from "../i18n";
import { artistPool, type Mode } from "../lib/pool";
import { trpc } from "../lib/trpc";

/** /burst/soda-stereo (top songs) and /burst/soda-stereo/all: random songs back to back. */
export const Route = createFileRoute("/burst/$slug/{-$mode}")({
  loader: async ({ context: { queryClient, trpc }, params }) => {
    if (params.mode !== undefined && params.mode !== "all") throw notFound();
    const mode: Mode = params.mode === "all" ? "all" : "top";

    const artist = await queryClient.ensureQueryData({
      ...trpc.artist.resolve.queryOptions({ ref: params.slug }),
      staleTime: Infinity,
    });
    if (!artist) throw notFound();
    if (artist.slug !== params.slug) {
      throw redirect({ to: "/burst/$slug/{-$mode}", params: { slug: artist.slug, mode: params.mode }, replace: true });
    }

    const pool = artistPool(artist.artistId, mode);
    await queryClient.ensureQueryData(trpc.burst.start.queryOptions({ pool }));
    return { pool, slug: artist.slug };
  },
  component: BurstPage,
  notFoundComponent: ArtistNotFound,
});

function BurstPage() {
  const { pool, slug } = Route.useLoaderData();
  const { data } = useSuspenseQuery({
    ...trpc.burst.start.queryOptions({ pool }),
    // The guess list doesn't change during a session.
    staleTime: Infinity,
    refetchInterval: (query) => (query.state.data?.status === "preparing" ? 1500 : false),
  });

  if (data.status === "preparing") return <Preparing progress={data.progress} />;

  return (
    <>
      <title>{t.burst.pageTitle(data.artist.name)}</title>
      <header className="flex flex-col items-center w-full max-w-lg gap-3 px-3 pt-5 pb-1 mx-auto">
        <div className="flex items-center justify-center w-full gap-2 text-lg leading-snug sm:text-2xl">
          <SearchBar artistName={data.artist.name} />
          <span className="shrink-0">{t.burst.heading}</span>
        </div>
        <ModeSwitch slug={slug} mode={pool.mode} burst />
      </header>
      <BgImage url={data.artist.pictureUrl} />
      {/* A new artist or pool starts a new session. */}
      <Burst key={`${pool.artistId}-${pool.mode}`} session={data} />
    </>
  );
}
