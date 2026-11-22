import { t } from "../../i18n";
import type { Puzzle } from "../../lib/trpc";
import { ArtistLink } from "../common/ArtistLink";

/** After a top-songs game, offers the same artist's harder mode. */
export default function PlayAllLink({ puzzle }: { puzzle: Puzzle }) {
  if (puzzle.pool.mode !== "top") return null;
  return (
    <ArtistLink
      slug={puzzle.artist.slug}
      mode="all"
      className="flex flex-col w-full gap-0.5 p-2 mb-2 text-center transition border-2 border-current rounded-ui hover:bg-hover"
    >
      <span className="font-bold">{t.result.playAll}</span>
      <span className="text-sm text-muted">{t.result.playAllHint}</span>
    </ArtistLink>
  );
}
