import { Link } from "@tanstack/react-router";
import type { ArtistRef } from "../../lib/storage";

// WHO CALLS THIS A BUBBLE?!!?!!?!??!?!?! I am not sure. I do
const HeardleBubble = ({ artist }: { artist: ArtistRef }) => (
  <Link
    className="relative w-3/4 overflow-hidden border rounded-box shrink-0 snap-center"
    to="/artist/$artistId"
    params={{ artistId: String(artist.id) }}
  >
    <h4 className="absolute inset-0 z-10 flex items-center justify-center p-3 font-bold text-center break-words pointer-events-none font-display text-balance">
      {artist.name}
    </h4>
    <img
      className="object-cover w-full transition-opacity aspect-square opacity-20 hover:opacity-40"
      referrerPolicy="no-referrer"
      src={artist.pictureUrl}
      alt={artist.name}
    />
  </Link>
);

export default HeardleBubble;
