import { useState } from "react";
import { AiOutlineStar, AiTwotoneStar } from "react-icons/ai";
import { t } from "../../i18n";
import { isFavorite, toggleFavorite, type ArtistRef } from "../../lib/storage";

const StarButton = ({ artist }: { artist: ArtistRef }) => {
  const [starred, setStarred] = useState(() => isFavorite(artist.id));
  return (
    <button
      aria-label={starred ? t.game.favoriteRemove : t.game.favoriteAdd}
      onClick={() => setStarred(toggleFavorite(artist))}
    >
      {starred ? <AiTwotoneStar size={25} /> : <AiOutlineStar size={25} />}
    </button>
  );
};

export default StarButton;
