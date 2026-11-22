import type { Game as GameState } from "../game/useGame";
import type { Puzzle } from "../lib/trpc";
import FailsDisplay from "./Game-thingies/FailsDisplay";
import GameControls from "./Game-thingies/GameControls";
import Player from "./Game-thingies/Player";
import FavoritesSlider from "./common/FavoritesSlider";
import StarButton from "./common/StarButton";
import { ArtistStatsDisplay } from "./modals/ArtistStats";
import { Instructions } from "./modals/Instructions";

type GameProps = { puzzle: Puzzle; game: GameState; resultScreen: React.ReactNode };

const Game = ({ puzzle, game, resultScreen }: GameProps) => (
  <div className="flex flex-col items-center w-full gap-4 mt-2 mb-8">
    <div className="w-full max-w-lg">
      {resultScreen}
      <div className="flex items-center justify-between px-2">
        <Instructions />
        <ArtistStatsDisplay pool={puzzle.pool} />
        <StarButton artist={puzzle.artist} />
      </div>
      <FailsDisplay attempts={game.attempts} maxAttempts={puzzle.rules.maxAttempts} />
      <section className="flex flex-col gap-3 py-2">
        <Player src={puzzle.audioUrl} clipSeconds={puzzle.rules.clipSeconds} unlockedSeconds={game.unlockedSeconds} />
        <GameControls game={game} options={puzzle.options} />
      </section>
    </div>
    <div className="w-full max-w-lg">
      <FavoritesSlider />
    </div>
  </div>
);

export default Game;
