import { useGame } from "../../game/useGame";
import type { Puzzle } from "../../lib/trpc";
import Game from "../Game";
import FailScreen from "../modals/FailScreen";
import WinningScreen from "../modals/WinningScreen";

const GameWrapper = ({ puzzle }: { puzzle: Puzzle }) => {
  const game = useGame(puzzle);
  const resultScreen =
    game.status === "playing" || !game.reveal ? null : game.status === "won" ? (
      <WinningScreen puzzle={puzzle} attempts={game.attempts} reveal={game.reveal} />
    ) : (
      <FailScreen puzzle={puzzle} reveal={game.reveal} />
    );
  return <Game puzzle={puzzle} game={game} resultScreen={resultScreen} />;
};

export default GameWrapper;
