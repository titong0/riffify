import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { poolKey } from "../lib/pool";
import {
  addRecentlyPlayed,
  loadGame,
  recordResult,
  saveGame,
  type Attempt,
  type GameRecord,
} from "../lib/storage";
import { trpc, type Puzzle, type SongOption } from "../lib/trpc";

export type GameStatus = "playing" | "won" | "lost";

function statusOf(record: GameRecord, maxAttempts: number): GameStatus {
  if (record.attempts.some((a) => a.type === "success")) return "won";
  if (record.attempts.length >= maxAttempts) return "lost";
  return "playing";
}

/**
 * Game state for one daily puzzle. The server decides whether a guess is
 * right and only reveals the answer when the game is over; the browser keeps
 * the attempts so a reload resumes the game.
 */
export function useGame(puzzle: Puzzle) {
  const key = poolKey(puzzle.pool);
  const { rules } = puzzle;
  const [record, setRecord] = useState(() => loadGame(key, puzzle.date));
  const guess = useMutation(trpc.puzzle.guess.mutationOptions());

  useEffect(() => {
    addRecentlyPlayed(puzzle.artist);
  }, [puzzle.artist]);

  const status = statusOf(record, rules.maxAttempts);
  const attemptIndex = record.attempts.length;
  const skipsUsed = record.attempts.filter((a) => a.type === "skip").length;

  async function play(option: SongOption | null) {
    if (status !== "playing" || guess.isPending) return;
    const result = await guess.mutateAsync({
      pool: puzzle.pool,
      date: puzzle.date,
      guessId: option?.id ?? null,
      attempt: attemptIndex + 1,
    });
    const attempt: Attempt = !option
      ? { type: "skip" }
      : { type: result.correct ? "success" : "fail", trackId: option.id, title: option.title };
    const next: GameRecord = {
      ...record,
      attempts: [...record.attempts, attempt],
      reveal: result.reveal ?? record.reveal,
    };
    setRecord(next);
    saveGame(key, next);
    const nextStatus = statusOf(next, rules.maxAttempts);
    if (nextStatus !== "playing") {
      recordResult(key, puzzle.date, nextStatus === "won", next.attempts.length, rules.maxAttempts);
    }
  }

  return {
    status,
    attempts: record.attempts,
    reveal: record.reveal,
    /** Seconds of audio the player may play right now. */
    unlockedSeconds:
      status === "playing"
        ? (rules.clipSeconds[attemptIndex] ?? rules.clipSeconds.at(-1)!)
        : rules.clipSeconds.at(-1)!,
    canSkip: status === "playing" && skipsUsed < rules.maxSkips && attemptIndex < rules.maxAttempts - 1,
    nextSkipSeconds: rules.clipSeconds[attemptIndex + 1] ?? null,
    guessedIds: new Set(record.attempts.flatMap((a) => (a.type === "skip" ? [] : [a.trackId]))),
    guess: (option: SongOption) => play(option),
    skip: () => play(null),
    pending: guess.isPending,
    error: guess.error,
  };
}

export type Game = ReturnType<typeof useGame>;
