import type { Attempt } from "../lib/storage";
import type { Reveal, SongOption } from "../lib/trpc";

export type GameStatus = "playing" | "won" | "lost";

export interface Rules {
  maxAttempts: number;
  maxSkips: number;
  clipSeconds: readonly number[];
}

export function statusOf(attempts: Attempt[], maxAttempts: number): GameStatus {
  if (attempts.some((a) => a.type === "success")) return "won";
  if (attempts.length >= maxAttempts) return "lost";
  return "playing";
}

/** Everything the controls derive from the attempts so far; shared by the daily game and burst mode. */
export function roundView(attempts: Attempt[], rules: Rules) {
  const status = statusOf(attempts, rules.maxAttempts);
  const attemptIndex = attempts.length;
  const skipsUsed = attempts.filter((a) => a.type === "skip").length;
  return {
    status,
    attemptIndex,
    /** Seconds of audio the player may play right now. */
    unlockedSeconds:
      status === "playing"
        ? (rules.clipSeconds[attemptIndex] ?? rules.clipSeconds.at(-1)!)
        : rules.clipSeconds.at(-1)!,
    canSkip: status === "playing" && skipsUsed < rules.maxSkips && attemptIndex < rules.maxAttempts - 1,
    nextSkipSeconds: rules.clipSeconds[attemptIndex + 1] ?? null,
    guessedIds: new Set(attempts.flatMap((a) => (a.type === "skip" ? [] : [a.trackId]))),
  };
}

export function toAttempt(option: SongOption | null, correct: boolean): Attempt {
  return !option
    ? { type: "skip" }
    : { type: correct ? "success" : "fail", trackId: option.id, title: option.title };
}

/** What the guess form needs, whatever the game mode. */
export interface GuessControls {
  status: GameStatus;
  attempts: Attempt[];
  reveal: Reveal | null;
  unlockedSeconds: number;
  canSkip: boolean;
  nextSkipSeconds: number | null;
  guessedIds: Set<number>;
  guess: (option: SongOption) => Promise<void>;
  skip: () => Promise<void>;
  pending: boolean;
  error: unknown;
}
