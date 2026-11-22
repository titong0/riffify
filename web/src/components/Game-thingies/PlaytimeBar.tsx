import { formatSeconds } from "../../lib/text";

type PlaytimeBarProps = {
  /** Clip lengths per attempt, e.g. [0.5, 1, 2, 4, 8]. */
  clipSeconds: readonly number[];
  unlockedSeconds: number;
  /** Seconds played so far in the current play. */
  position: number;
};

/**
 * Segmented bar: each segment is the extra audio one more attempt unlocks.
 * Segments are equally wide (the clips double each time, so a time-proportional
 * bar would make the first ones a few pixels wide); progress fills each segment
 * in proportion to its own seconds.
 */
const PlaytimeBar = ({ clipSeconds, unlockedSeconds, position }: PlaytimeBarProps) => {
  const marks = [...new Set(clipSeconds)].sort((a, b) => a - b);
  const segments = marks.map((end, i) => ({ start: marks[i - 1] ?? 0, end }));
  const width = 100 / Math.max(1, segments.length);
  const filled = segments.reduce((sum, { start, end }) => {
    const share = Math.min(1, Math.max(0, (position - start) / (end - start)));
    return sum + share * width;
  }, 0);

  return (
    <div className="flex flex-col w-full col-span-9">
      <div className="relative flex w-full h-4 overflow-hidden border border-line rounded-ui bg-linear-to-r from-grad-1 via-grad-2 to-grad-3">
        <div className="absolute inset-y-0 left-0 bg-black/25" style={{ width: `${filled}%` }} />
        {segments.map(({ end }) => (
          <div
            key={end}
            style={{ width: `${width}%` }}
            className={`h-full border-r last:border-r-0 border-line ${end > unlockedSeconds ? "bg-locked" : ""}`}
          />
        ))}
      </div>
      <div className="flex">
        {segments.map(({ end }) => (
          <span
            key={end}
            style={{ width: `${width}%` }}
            className={`text-center tabular-nums ${end > unlockedSeconds ? "text-faint" : ""}`}
          >
            {formatSeconds(end)}
          </span>
        ))}
      </div>
    </div>
  );
};

export default PlaytimeBar;
