import { useRef, useState } from "react";
import { getFavorites } from "../../lib/storage";
import { t } from "../../i18n";
import HeardleBubble from "./HeardleBubble";

const FavoritesSlider = () => {
  const [favorites] = useState(getFavorites);
  const [currentIndex, setCurrentIndex] = useState(0);
  const parentRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    const parent = parentRef.current;
    const itemWidth = parent?.children[0]?.scrollWidth;
    if (!parent || !itemWidth) return;
    parent.scrollTo({
      behavior: "smooth",
      left: parent.scrollLeft + (direction === "right" ? itemWidth : -itemWidth),
    });
    setCurrentIndex((i) => (direction === "right" ? i + 1 : i - 1));
  };

  if (!favorites.length) return null;
  return (
    <div>
      <h3 className="my-3 text-center">{t.search.favorites}</h3>
      <div className="flex items-center w-full gap-4">
        <button
          className="w-12 p-3 transition border rounded-box bg-surface/40 disabled:opacity-30"
          onClick={() => scroll("left")}
          disabled={currentIndex === 0}
        >
          &lt;
        </button>
        <div
          className={`flex ${favorites.length === 1 ? "justify-center" : ""} w-full gap-4 overflow-x-hidden snap-x snap-mandatory`}
          ref={parentRef}
        >
          {favorites.map((artist) => (
            <HeardleBubble artist={artist} key={artist.id} />
          ))}
        </div>
        <button
          className="w-12 p-3 transition border rounded-box bg-surface/40 disabled:opacity-30"
          onClick={() => scroll("right")}
          disabled={currentIndex >= favorites.length - 1}
        >
          &gt;
        </button>
      </div>
    </div>
  );
};

export default FavoritesSlider;
