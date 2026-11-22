import { Link } from "@tanstack/react-router";
import { t } from "../i18n";
import { formatCount } from "../lib/text";
import type { ArtistResult } from "../lib/trpc";

const ArtistResultItem = ({ artist }: { artist: ArtistResult }) => (
  <Link to="/artist/$artistId" params={{ artistId: String(artist.id) }}>
    <div className="flex items-center p-2 border-b border-current hover:bg-hover">
      <img
        src={artist.pictureUrl}
        referrerPolicy="no-referrer"
        width={50}
        height={50}
        loading="lazy"
        className="rounded-full shrink-0"
        alt=""
      />
      <div className="items-center justify-between flex-1 min-w-0 gap-3 mx-3 sm:flex">
        <span className="block break-words">{artist.name}</span>
        <div className="text-xs text-muted shrink-0">{t.search.fans(formatCount(artist.fans))}</div>
      </div>
    </div>
  </Link>
);

export default ArtistResultItem;
