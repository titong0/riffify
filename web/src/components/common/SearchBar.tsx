import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BsSearch } from "react-icons/bs";

/** Inline "change artist" search shown in page headers. */
const SearchBar = ({ artistName }: { artistName: string }) => {
  const [showInput, setShowInput] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="inline text-center py-7">
      {showInput ? (
        <form
          className="flex ml-auto"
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
            className="p-1 my-2 mr-2 transition rounded-box bg-surface/60 focus:border text-ink animate-weigthen"
            type="text"
          />
        </form>
      ) : (
        <button
          onClick={() => setShowInput(true)}
          className="flex items-center justify-between px-2 mr-2 border-2 bg-surface/60"
        >
          {artistName}
          <BsSearch className="ml-2" size={15} />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
