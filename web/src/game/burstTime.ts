/**
 * Burst mode is scored by time alone: the seconds spent on each song plus a
 * fixed penalty for every wrong guess and every passed song. Lower is better.
 */

export type SongOutcome = "won" | "lost" | "passed";

/** Penalty seconds for one song: one per wrong guess, one for passing it. */
export function songPenalty(outcome: SongOutcome, misses: number, penaltySeconds: number): number {
  return (misses + (outcome === "passed" ? 1 : 0)) * penaltySeconds;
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
