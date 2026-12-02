import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { poolKey } from "../lib/pool";
import { loadBestStreak, rememberArtist, saveBestStreak, type Attempt } from "../lib/storage";
import { trpc, type BurstSession, type Reveal, type SongOption } from "../lib/trpc";
import { roundView, statusOf, toAttempt, type GuessControls } from "./round";

type Round = { roundId: string; audioUrl: string; catalog: string };
/** Round ids sent back so the server avoids repeating songs within a session. */
const RECENT_ROUNDS = 50;

/**
 * Burst mode: random songs from one pool, back to back. Each round works like
 * a daily puzzle (the server keeps the answer), and the next round is fetched
 * while the result is on screen so "next" is instant. Nothing but the best
 * streak is stored: reloading starts a new session.
 *
 * The catalog can be rebuilt mid-session (new rules, new releases, the model's
 * picks), and later rounds come from the new one. Each round says which
 * catalog it was drawn from; when that isn't the session's, the guess list is
 * reloaded before the round is shown, so the answer is always in it.
 */
export function useBurst(session: BurstSession) {
  const { pool, rules } = session;
  const key = poolKey(pool);
  const queryClient = useQueryClient();
  const catalog = useRef(session.catalog);
  catalog.current = session.catalog;
  const nextRound = useMutation(trpc.burst.next.mutationOptions());
  const checkGuess = useMutation(trpc.burst.guess.mutationOptions());

  const [round, setRound] = useState<Round | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [score, setScore] = useState({ played: 0, won: 0, streak: 0 });
  const [best, setBest] = useState(() => loadBestStreak(key));
  const recent = useRef<string[]>([]);
  const queued = useRef<Promise<Round> | null>(null);

  useEffect(() => {
    rememberArtist(session.artist);
  }, [session.artist]);

  const { mutateAsync: requestRound } = nextRound;
  const fetchRound = useCallback(() => {
    const promise = requestRound({ pool, recentRoundIds: recent.current.slice(0, RECENT_ROUNDS) }).then((r) => {
      recent.current = [r.roundId, ...recent.current].slice(0, RECENT_ROUNDS);
      return r;
    });
    // A failed prefetch is retried when the player asks for the next round.
    promise.catch(() => {
      if (queued.current === promise) queued.current = null;
    });
    return promise;
  }, [requestRound, pool]);

  const advance = useCallback(async () => {
    const pending = queued.current ?? fetchRound();
    queued.current = null;
    const r = await pending;
    if (r.catalog !== catalog.current) {
      // Updates the cached session, so the new guess list arrives as props.
      await queryClient
        .fetchQuery({ ...trpc.burst.start.queryOptions({ pool }), staleTime: 0 })
        .catch(() => {});
    }
    setRound(r);
    setAttempts([]);
    setReveal(null);
  }, [fetchRound, queryClient, pool]);

  // First round. The ref keeps React's double mount in development from creating two.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void advance().catch(() => {});
  }, [advance]);

  const view = roundView(attempts, rules);

  async function play(option: SongOption | null) {
    if (!round || view.status !== "playing" || checkGuess.isPending) return;
    const result = await checkGuess.mutateAsync({
      roundId: round.roundId,
      guessId: option?.id ?? null,
      attempt: view.attemptIndex + 1,
    });
    const next = [...attempts, toAttempt(option, result.correct)];
    setAttempts(next);
    const status = statusOf(next, rules.maxAttempts);
    if (status === "playing") return;

    setReveal(result.reveal);
    const won = status === "won";
    const streak = won ? score.streak + 1 : 0;
    setScore({ played: score.played + 1, won: score.won + (won ? 1 : 0), streak });
    if (streak > best) {
      setBest(streak);
      saveBestStreak(key, streak);
    }
    queued.current = fetchRound();
  }

  const game: GuessControls = {
    ...view,
    attempts,
    reveal,
    guess: (option: SongOption) => play(option),
    skip: () => play(null),
    pending: checkGuess.isPending,
    error: checkGuess.error,
  };

  return {
    game,
    round,
    score,
    best,
    next: advance,
    loadingRound: nextRound.isPending && !round,
    roundError: round ? null : nextRound.error,
  };
}
