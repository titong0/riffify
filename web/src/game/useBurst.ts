import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { poolKey } from "../lib/pool";
import { loadBestTime, rememberArtist, saveBestTime, type Attempt } from "../lib/storage";
import { trpc, type BurstSession, type Reveal, type SongOption } from "../lib/trpc";
import { loadClip, unlockAudio } from "./burstAudio";
import { runSeconds, songPenalty, type SongOutcome } from "./burstTime";
import { roundView, toAttempt } from "./round";

export type BurstRound = { roundId: string; audioUrl: string; catalog: string; buffer: AudioBuffer };
export type SongResult = {
  roundId: string;
  outcome: SongOutcome;
  /** Attempt that got it right (won only). */
  attempt: number;
  /** On the clock. */
  seconds: number;
  /** Added for wrong guesses and passing. */
  penalty: number;
  /** Filled in a moment later for passed songs. */
  reveal: Reveal | null;
};
type Phase = "intro" | "running" | "done";
/** The last thing that happened, for a brief flash on screen. `id` changes every time. */
export type BurstEvent =
  | { id: number; kind: "miss"; penalty: number }
  | { id: number; kind: "song"; result: SongResult };

/** Rounds kept ready (created and their audio decoded) ahead of the current one. */
const LOOKAHEAD = 5;
/** Round ids sent back so the server avoids repeating songs within a session. */
const RECENT_ROUNDS = 50;

/**
 * Burst mode: a race through `rules.songs` random songs from one pool,
 * scored by time. The clock runs while a song is on screen (not while a guess
 * is being checked or a round is loading); wrong guesses and passed songs add
 * `rules.penaltySeconds` each. Rounds are prepared ahead, audio included, so
 * moving on is instant.
 *
 * The catalog can be rebuilt mid-session. Each round says which catalog it
 * was drawn from; when that isn't the session's, the guess list is reloaded
 * before the round is shown, so the answer is always in it.
 */
export function useBurst(session: BurstSession) {
  const { pool, rules } = session;
  const key = poolKey(pool);
  const queryClient = useQueryClient();
  const catalog = useRef(session.catalog);
  catalog.current = session.catalog;
  const { mutateAsync: requestRound } = useMutation(trpc.burst.next.mutationOptions());
  const checkGuess = useMutation(trpc.burst.guess.mutationOptions());
  const { mutateAsync: revealPassed } = useMutation(trpc.burst.pass.mutationOptions());

  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState<BurstRound | null>(null);
  const [roundError, setRoundError] = useState<unknown>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [results, setResults] = useState<SongResult[]>([]);
  const [event, setEvent] = useState<BurstEvent | null>(null);
  const [best, setBest] = useState(() => loadBestTime(key));
  const [newBest, setNewBest] = useState(false);
  const clock = useSongClock();

  const recent = useRef<string[]>([]);
  const queue = useRef<Promise<BurstRound>[]>([]);
  // Round requests go one at a time, so each one knows the songs before it.
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  /** Bumped on every new run, so stale async work from the last one is ignored. */
  const run = useRef(0);

  useEffect(() => {
    rememberArtist(session.artist);
  }, [session.artist]);

  const prepare = useCallback(() => {
    const created = chain.current.then(() =>
      requestRound({ pool, recentRoundIds: recent.current.slice(0, RECENT_ROUNDS) }),
    );
    chain.current = created.catch(() => {});
    const promise = created.then(async (r) => {
      recent.current = [r.roundId, ...recent.current].slice(0, RECENT_ROUNDS);
      return { ...r, buffer: await loadClip(r.audioUrl) };
    });
    // A failed round leaves the queue; the next one is fetched on demand.
    promise.catch(() => {
      queue.current = queue.current.filter((p) => p !== promise);
    });
    return promise;
  }, [requestRound, pool]);

  const fill = useCallback(() => {
    while (queue.current.length < LOOKAHEAD) queue.current.push(prepare());
  }, [prepare]);

  // Start preparing the first rounds while the intro is on screen.
  const prepared = useRef(false);
  useEffect(() => {
    if (prepared.current) return;
    prepared.current = true;
    fill();
  }, [fill]);

  const advance = useCallback(async () => {
    const id = run.current;
    setRound(null);
    setRoundError(null);
    try {
      const pending = queue.current.shift() ?? prepare();
      fill();
      const r = await pending;
      if (r.catalog !== catalog.current) {
        // Updates the cached session, so the new guess list arrives as props.
        await queryClient
          .fetchQuery({ ...trpc.burst.start.queryOptions({ pool }), staleTime: 0 })
          .catch(() => {});
      }
      if (id !== run.current) return;
      setAttempts([]);
      setRound(r);
      clock.reset();
    } catch (error) {
      if (id === run.current) setRoundError(error);
    }
  }, [prepare, fill, queryClient, pool, clock]);

  function start() {
    unlockAudio();
    run.current++;
    setResults([]);
    setEvent(null);
    setNewBest(false);
    setPhase("running");
    void advance();
  }

  function finishSong(outcome: SongOutcome, attempt: number, seconds: number, reveal: Reveal | null) {
    const misses = attempts.filter((a) => a.type === "fail").length + (outcome === "lost" ? 1 : 0);
    const result: SongResult = {
      roundId: round!.roundId,
      outcome,
      attempt,
      seconds,
      penalty: songPenalty(outcome, misses, rules.penaltySeconds),
      reveal,
    };
    setEvent({ id: Date.now(), kind: "song", result });
    // Through the updater, since a passed song's reveal may have landed meanwhile.
    setResults((all) => [...all, result]);
    if (results.length + 1 < rules.songs) return void advance();

    setRound(null);
    setPhase("done");
    const ms = Math.round(runSeconds([...results, result]) * 1000);
    if (best === null || ms < best) {
      setBest(ms);
      setNewBest(true);
      saveBestTime(key, ms);
    }
  }

  const view = roundView(attempts, rules);
  const playing = phase === "running" && round !== null && view.status === "playing";

  async function guess(option: SongOption) {
    if (!round || !playing || checkGuess.isPending) return;
    const seconds = clock.pause();
    const attempt = view.attemptIndex + 1;
    let result;
    try {
      result = await checkGuess.mutateAsync({ roundId: round.roundId, guessId: option.id, attempt });
    } catch {
      clock.resume();
      return;
    }
    if (result.correct) return finishSong("won", attempt, seconds, result.reveal);
    if (result.reveal) return finishSong("lost", attempt, seconds, result.reveal);
    setAttempts([...attempts, toAttempt(option, false)]);
    setEvent({ id: Date.now(), kind: "miss", penalty: rules.penaltySeconds });
    clock.resume();
  }

  /** More audio. Never the last attempt, so it never ends the song: no server needed. */
  function skip() {
    if (!playing || !view.canSkip || checkGuess.isPending) return;
    setAttempts([...attempts, toAttempt(null, false)]);
  }

  /** Move on to the next song, for a penalty. */
  function pass() {
    if (!round || !playing || checkGuess.isPending) return;
    const { roundId } = round;
    finishSong("passed", 0, clock.pause(), null);
    void revealPassed({ roundId })
      .then((reveal) => setResults((all) => all.map((r) => (r.roundId === roundId ? { ...r, reveal } : r))))
      .catch(() => {});
  }

  return {
    phase,
    round,
    rules,
    attempts,
    view,
    results,
    event,
    /** Penalties so far in the current song (wrong guesses). */
    songPenalty: attempts.filter((a) => a.type === "fail").length * rules.penaltySeconds,
    best,
    newBest,
    clock,
    start,
    guess,
    skip,
    pass,
    retry: () => void advance(),
    pending: checkGuess.isPending,
    error: checkGuess.error,
    roundError,
  };
}

export type Burst = ReturnType<typeof useBurst>;

/**
 * The current song's clock. `pause` returns the seconds so far; the UI reads
 * `seconds()` on its own animation frame, so the hook doesn't re-render.
 */
function useSongClock() {
  const elapsed = useRef(0);
  const since = useRef<number | null>(null);
  const [api] = useState(() => {
    const seconds = () => (elapsed.current + (since.current === null ? 0 : performance.now() - since.current)) / 1000;
    return {
      seconds,
      reset() {
        elapsed.current = 0;
        since.current = performance.now();
      },
      pause() {
        const s = seconds();
        elapsed.current = s * 1000;
        since.current = null;
        return s;
      },
      resume() {
        if (since.current === null) since.current = performance.now();
      },
    };
  });
  return api;
}
