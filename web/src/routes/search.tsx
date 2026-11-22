import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import ArtistResultItem from "../components/ArtistResultItem";
import { t } from "../i18n";
import BackButton from "../components/common/BackButton";
import SearchBar from "../components/common/SearchBar";
import { trpc, type RouterOutputs } from "../lib/trpc";

export const Route = createFileRoute("/search")({
  validateSearch: z.object({ q: z.string().trim().catch("") }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: async ({ context: { queryClient, trpc }, deps }) => {
    if (!deps.q) return;
    const results = await queryClient.ensureQueryData(trpc.search.artists.queryOptions({ q: deps.q }));
    // Clicking a result then needs no extra request to turn the slug into an artist.
    for (const artist of results) {
      const resolved: RouterOutputs["artist"]["resolve"] = { artistId: artist.id, slug: artist.slug };
      queryClient.setQueryData(trpc.artist.resolve.queryKey({ ref: artist.slug }), resolved);
    }
  },
  component: SearchResults,
});

function SearchResults() {
  const { q } = Route.useSearch();
  if (!q) return <NoResults q={q} />;
  return <Results q={q} />;
}

function Results({ q }: { q: string }) {
  const { data: results } = useSuspenseQuery(trpc.search.artists.queryOptions({ q }));
  if (results.length === 0) return <NoResults q={q} />;
  return (
    <div className="flex justify-center w-full">
      <div className="flex flex-col w-full max-w-2xl">
        <title>{t.search.resultsTitle(q)}</title>
        <h2 className="flex flex-wrap items-center justify-center px-3 my-5 text-xl font-bold text-center gap-x-2 gap-y-1">
          {t.search.resultsFor} <SearchBar artistName={q} />
        </h2>
        <div className="animate-[fade-in_1s_ease-in]">
          {results.map((artist) => (
            <ArtistResultItem key={artist.id} artist={artist} />
          ))}
        </div>
      </div>
    </div>
  );
}

function NoResults({ q }: { q: string }) {
  return (
    <div className="flex justify-center w-full">
      <div className="flex flex-col items-center w-full max-w-2xl">
        <h2 className="px-3 my-8 text-xl font-bold text-center">
          <span className="text-danger">{t.search.noResults}</span> {t.search.noResultsFor(q)}
        </h2>
        <BackButton />
      </div>
    </div>
  );
}
