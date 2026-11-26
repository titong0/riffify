import { useState } from "react";
import type { Game } from "../../game/useGame";
import { formatSeconds } from "../../lib/text";
import { errorMessage, type SongOption } from "../../lib/trpc";
import CTA from "../common/CTA";
import { t } from "../../i18n";
import Combobox from "./Combobox";

type GameControlsProps = { game: Game; options: SongOption[] };

const GameControls = ({ game, options }: GameControlsProps) => {
  const [selected, setSelected] = useState<SongOption | null>(null);
  const playing = game.status === "playing";

  return (
    <form
      className="flex flex-col gap-2 px-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selected) return;
        await game.guess(selected);
        setSelected(null);
      }}
    >
      <Combobox
        options={options}
        excludedIds={game.guessedIds}
        selected={selected}
        onSelect={setSelected}
        disabled={!playing}
      />
      {game.error ? <p className="text-sm text-danger">{errorMessage(game.error)}</p> : null}
      <div className="flex items-center justify-between w-full gap-2">
        <button
          className="px-3 py-2 border border-current rounded-box enabled:hover:bg-hover disabled:opacity-50"
          disabled={!game.canSkip || game.pending}
          type="button"
          onClick={() => void game.skip()}
        >
          {game.canSkip && game.nextSkipSeconds ? t.game.skip(formatSeconds(game.nextSkipSeconds)) : t.game.noSkips}
        </button>
        <CTA type="submit" className="px-6 py-2 w-fit" disabled={!selected || !playing || game.pending}>
          {game.pending ? t.game.checking : t.game.guess}
        </CTA>
      </div>
    </form>
  );
};

export default GameControls;
