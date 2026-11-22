import { AiOutlineStar, AiTwotoneStar } from "react-icons/ai";
import { t } from "../../i18n";
import { toggleFavorite, useIsFavorite, type ArtistRef } from "../../lib/storage";

const StarButton = ({ artist }: { artist: ArtistRef }) => {
  const starred = useIsFavorite(artist.id);
  return (
    <button
      aria-label={starred ? t.game.favoriteRemove : t.game.favoriteAdd}
      aria-pressed={starred}
      onClick={() => toggleFavorite(artist)}
    >
      {starred ? <AiTwotoneStar size={25} /> : <AiOutlineStar size={25} />}
    </button>
  );
};

export default StarButton;
