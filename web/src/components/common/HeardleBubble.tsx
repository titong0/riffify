import { Link } from "@tanstack/react-router";
import type { ArtistRef } from "../../lib/storage";

// WHO CALLS THIS A BUBBLE?!!?!!?!??!?!?! I am not sure. I do
const HeardleBubble = ({ artist }: { artist: ArtistRef }) => (
  <Link
    className="relative w-3/4 overflow-hidden border rounded-box shrink-0 snap-center"
    to="/artist/$artistId"
    params={{ artistId: String(artist.id) }}
  >
    <h4 className="absolute z-10 font-bold font-display -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">{artist.name}</h4>
    <img
      className="w-full transition-opacity opacity-20 hover:opacity-40"
      referrerPolicy="no-referrer"
      src={artist.pictureUrl}
      alt={artist.name}
    />
  </Link>
);

export default HeardleBubble;
