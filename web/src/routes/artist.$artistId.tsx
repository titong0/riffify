import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { z } from "zod";
import GameWrapper from "../components/Game-thingies/GameWrapper";
import BgImage from "../components/common/BgImage";
import Preparing from "../components/common/Preparing";
import SearchBar from "../components/common/SearchBar";
import { artistPool, type Mode } from "../lib/pool";
import { t } from "../i18n";
import { trpc } from "../lib/trpc";

const ArtistIdSchema = z.coerce.number().int().positive();

export const Route = createFileRoute("/artist/$artistId")({
  // Optional in links (`top` by default); invalid values fall back silently.
  validateSearch: z.object({ mode: z.enum(["top", "all"]).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ mode: search.mode ?? "top" }),
  loader: async ({ context, params, deps }) => {
    const artistId = ArtistIdSchema.safeParse(params.artistId);
    // Old Riffify links used YouTube channel ids.
    if (!artistId.success) throw notFound();
    const pool = artistPool(artistId.data, deps.mode);
    await context.queryClient.ensureQueryData(context.trpc.puzzle.today.queryOptions({ pool }));
    return { pool };
  },
  component: ArtistPage,
  notFoundComponent: OldLink,
});

function ArtistPage() {
  const { pool } = Route.useLoaderData();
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
        <ModeSwitch artistId={pool.artistId} mode={pool.mode} />
      </header>
      <BgImage url={data.artist.pictureUrl} />
      <GameWrapper key={`${pool.mode}-${data.date}`} puzzle={data} />
    </>
  );
}

function ModeSwitch({ artistId, mode }: { artistId: number; mode: Mode }) {
  const options: { value: Mode; label: string }[] = [
    { value: "top", label: t.artist.modes.top },
    { value: "all", label: t.artist.modes.all },
  ];
  return (
    <div className="flex flex-wrap justify-center gap-2 text-xs sm:text-sm">
      {options.map((option) => (
        <Link
          key={option.value}
          to="/artist/$artistId"
          params={{ artistId: String(artistId) }}
          search={{ mode: option.value }}
          className={`px-3 py-1 border rounded-full whitespace-nowrap ${
            option.value === mode ? "bg-ink text-surface border-ink" : "border-current opacity-70 hover:opacity-100"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  );
}

function OldLink() {
  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold">{t.artist.oldLinkTitle}</h2>
      <p>{t.artist.oldLinkBody}</p>
      <Link to="/" className="px-6 py-2 border rounded-box border-current">
        {t.common.goHome}
      </Link>
    </div>
  );
}
