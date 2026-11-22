/**
 * Chooses the next song for a pool: never repeat a song until every song in
 * the pool has been played, then avoid the most recent half.
 *
 * @param candidates track ids in the pool
 * @param history track ids already used, most recent first
 */
export function pickTrack(
  candidates: readonly number[],
  history: readonly number[],
  random: () => number = secureRandom,
): number {
  if (candidates.length === 0) throw new Error("cannot pick from an empty pool");
  const used = new Set(history);
  let available = candidates.filter((id) => !used.has(id));
  if (available.length === 0) {
    const recent = new Set(history.slice(0, Math.floor(candidates.length / 2)));
    available = candidates.filter((id) => !recent.has(id));
  }
  if (available.length === 0) available = [...candidates];
  return available[Math.floor(random() * available.length)]!;
}

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}
