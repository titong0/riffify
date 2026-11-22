import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BsSearch } from "react-icons/bs";
import { twMerge } from "tailwind-merge";

/**
 * Inline "change artist" search shown in page headers. Long names wrap (at most
 * two lines, balanced) instead of pushing the rest of the header off screen.
 */
const SearchBar = ({ artistName, className }: { artistName: string; className?: string }) => {
  const [showInput, setShowInput] = useState(false);
  const navigate = useNavigate();
  return (
    <div className={twMerge("min-w-0 max-w-full", showInput && "flex-1", className)}>
      {showInput ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            if (q) void navigate({ to: "/search", search: { q } });
          }}
        >
          <input
            autoFocus
            name="q"
            defaultValue={artistName}
            enterKeyHint="search"
            className="w-full min-w-0 px-2 py-1 transition border-2 border-transparent rounded-box bg-surface/60 focus:border-current text-ink animate-weigthen"
            type="text"
          />
        </form>
      ) : (
        <button
          onClick={() => setShowInput(true)}
          title={artistName}
          className="flex items-center max-w-full gap-2 px-2 py-0.5 text-center border-2 bg-surface/60"
        >
          <span className="min-w-0 break-words line-clamp-2 text-balance">{artistName}</span>
          <BsSearch className="shrink-0" size={15} />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
