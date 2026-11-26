import { AiOutlineLoading } from "react-icons/ai";
import { useBurst } from "../game/useBurst";
import { t } from "../i18n";
import { errorMessage, type BurstSession } from "../lib/trpc";
import FailsDisplay from "./Game-thingies/FailsDisplay";
import GameControls from "./Game-thingies/GameControls";
import Player from "./Game-thingies/Player";
import CTA from "./common/CTA";
import StarButton from "./common/StarButton";
import { Instructions } from "./modals/Instructions";
import SongSnippet from "./modals/SongSnippet";

/** Burst mode screen: score, then either the current round or its result and "next". */
const Burst = ({ session }: { session: BurstSession }) => {
  const burst = useBurst(session);
  const { game, round, score } = burst;
  const over = game.status !== "playing" && game.reveal;

  return (
    <div className="flex flex-col items-center w-full gap-4 mt-2 mb-8">
      <div className="w-full max-w-lg">
        <p className="px-3 text-sm text-center text-muted">{t.burst.intro}</p>
        <div className="flex items-center justify-between px-2 pt-2">
          <Instructions />
          <dl className="flex gap-4 text-sm" aria-live="polite">
            <Stat label={t.burst.streak} value={score.streak} />
            <Stat label={t.burst.best} value={burst.best} />
            <Stat label={t.burst.guessed} value={`${score.won}/${score.played}`} />
          </dl>
          <StarButton artist={session.artist} />
        </div>

        {!round ? (
          <div className="flex flex-col items-center gap-3 py-10">
            {burst.roundError ? (
              <>
                <p className="text-danger">{errorMessage(burst.roundError)}</p>
                <CTA className="px-6 py-2" onClick={() => void burst.next().catch(() => {})}>
                  {t.common.tryAgain}
                </CTA>
              </>
            ) : (
              <>
                <AiOutlineLoading size={30} className="animate-spin" aria-hidden />
                <p>{t.burst.picking}</p>
              </>
            )}
          </div>
        ) : over ? (
          <section className="flex flex-col gap-4 px-2 py-3 animate-[fade-in_300ms]">
            <SongSnippet
              // A fresh player per round, so the previous song never keeps playing.
              key={round.roundId}
              reveal={game.reveal!}
              audioUrl={round.audioUrl}
              title={<span className="text-2xl font-bold">{game.status === "won" ? t.burst.won : t.burst.lost}</span>}
            />
            <CTA autoFocus className="w-full p-3 text-lg" onClick={() => void burst.next().catch(() => {})}>
              {t.burst.next}
            </CTA>
          </section>
        ) : (
          <>
            <FailsDisplay attempts={game.attempts} maxAttempts={session.rules.maxAttempts} />
            <section className="flex flex-col gap-3 py-2">
              <Player
                key={`player-${round.roundId}`}
                src={round.audioUrl}
                clipSeconds={session.rules.clipSeconds}
                unlockedSeconds={game.unlockedSeconds}
              />
              <GameControls key={`controls-${round.roundId}`} game={game} options={session.options} />
            </section>
          </>
        )}
      </div>
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: number | string }) => (
  <div className="flex flex-col items-center leading-tight">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="font-bold tabular-nums">{value}</dd>
  </div>
);

export default Burst;
