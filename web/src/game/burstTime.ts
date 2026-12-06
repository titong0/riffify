/**
 * Burst mode is scored by songs guessed, then time: the seconds spent on
 * each song plus a fixed penalty for every passed song. Wrong guesses cost
 * nothing extra; they already cost the song when the tries run out.
 */

export type SongOutcome = "won" | "lost" | "passed";

/** Penalty seconds for one song: only passing costs time. */
export function songPenalty(outcome: SongOutcome, penaltySeconds: number): number {
  return outcome === "passed" ? penaltySeconds : 0;
}

export type RunScore = { guessed: number; ms: number };

/** More songs guessed wins; on a tie, less time. */
export function isBetter(run: RunScore, best: RunScore | null): boolean {
  if (!best) return true;
  return run.guessed !== best.guessed ? run.guessed > best.guessed : run.ms < best.ms;
}

export function runSeconds(songs: readonly { seconds: number; penalty: number }[]): number {
  return songs.reduce((sum, s) => sum + s.seconds + s.penalty, 0);
}

/** "17.34" / "1:02.30" (with the locale's decimal mark). `digits` 1 for the live clock, 2 for results. */
export function formatRunTime(seconds: number, digits: 1 | 2, locale: string): string {
  const scale = 10 ** digits;
  // Floor, so the clock never shows a tenth it hasn't reached yet.
  const total = Math.floor(seconds * scale) / scale;
  const minutes = Math.floor(total / 60);
  const rest = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    minimumIntegerDigits: minutes ? 2 : 1,
  }).format(total - minutes * 60);
  return minutes ? `${minutes}:${rest}` : rest;
}
