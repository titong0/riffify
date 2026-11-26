import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { poolKey } from "../lib/pool";
import {
  loadGame,
  recordResult,
  rememberArtist,
  saveGame,
  type GameRecord,
} from "../lib/storage";
import { trpc, type Puzzle, type SongOption } from "../lib/trpc";
import { roundView, statusOf, toAttempt, type GuessControls } from "./round";

export type { GameStatus } from "./round";

/**
 * Game state for one daily puzzle. The server decides whether a guess is
 * right and only reveals the answer when the game is over; the browser keeps
 * the attempts so a reload resumes the game.
 */
export function useGame(puzzle: Puzzle): GuessControls {
  const key = poolKey(puzzle.pool);
  const { rules } = puzzle;
  const [record, setRecord] = useState(() => loadGame(key, puzzle.date));
  const guess = useMutation(trpc.puzzle.guess.mutationOptions());

  useEffect(() => {
    rememberArtist(puzzle.artist);
  }, [puzzle.artist]);

  const view = roundView(record.attempts, rules);
  const { status, attemptIndex } = view;

  async function play(option: SongOption | null) {
    if (status !== "playing" || guess.isPending) return;
    const result = await guess.mutateAsync({
      pool: puzzle.pool,
      date: puzzle.date,
      guessId: option?.id ?? null,
      attempt: attemptIndex + 1,
    });
    const next: GameRecord = {
      ...record,
      attempts: [...record.attempts, toAttempt(option, result.correct)],
      reveal: result.reveal ?? record.reveal,
    };
    setRecord(next);
    saveGame(key, next);
    const nextStatus = statusOf(next.attempts, rules.maxAttempts);
    if (nextStatus !== "playing") {
      recordResult(key, puzzle.date, nextStatus === "won", next.attempts.length, rules.maxAttempts);
    }
  }

  return {
    ...view,
    attempts: record.attempts,
    reveal: record.reveal,
    guess: (option: SongOption) => play(option),
    skip: () => play(null),
    pending: guess.isPending,
    error: guess.error,
  };
}

export type Game = GuessControls;
