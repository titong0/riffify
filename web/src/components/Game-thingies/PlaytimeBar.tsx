type PlaytimeBarProps = {
  /** Clip lengths per attempt, e.g. [2, 4, 8, 16, 16]. */
  clipSeconds: readonly number[];
  unlockedSeconds: number;
  /** Seconds played so far in the current play. */
  position: number;
};

/** Segmented bar: each segment is the extra audio one more attempt unlocks. */
const PlaytimeBar = ({ clipSeconds, unlockedSeconds, position }: PlaytimeBarProps) => {
  const marks = [...new Set(clipSeconds)].sort((a, b) => a - b);
  const total = marks.at(-1) ?? 16;
  const segments = marks.map((end, i) => ({ start: marks[i - 1] ?? 0, end }));

  return (
    <div className="flex flex-col w-full col-span-9">
      <div className="relative flex w-full h-4 overflow-hidden border border-line rounded-ui bg-linear-to-r from-grad-1 via-grad-2 to-grad-3">
        <div
          className="absolute inset-y-0 left-0 bg-black/25"
          style={{ width: `${Math.min(100, (position / total) * 100)}%` }}
        />
        {segments.map(({ start, end }) => (
          <div
            key={end}
            style={{ width: `${((end - start) / total) * 100}%` }}
            className={`h-full border-r last:border-r-0 border-line ${end > unlockedSeconds ? "bg-locked" : ""}`}
          />
        ))}
      </div>
      <div className="flex">
        {segments.map(({ start, end }) => (
          <span
            key={end}
            style={{ width: `${((end - start) / total) * 100}%` }}
            className={`text-center ${end > unlockedSeconds ? "text-faint" : ""}`}
          >
            {end}s
          </span>
        ))}
      </div>
    </div>
  );
};

export default PlaytimeBar;
