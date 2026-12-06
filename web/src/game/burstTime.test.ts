import { describe, expect, it } from "vitest";
import { formatRunTime, isBetter, runSeconds, songPenalty } from "./burstTime";

describe("burst time", () => {
  it("only charges passing", () => {
    expect(songPenalty("won", 7)).toBe(0);
    expect(songPenalty("lost", 7)).toBe(0);
    expect(songPenalty("passed", 7)).toBe(7);
  });

  it("ranks by songs guessed, then time", () => {
    expect(isBetter({ guessed: 9, ms: 90_000 }, { guessed: 8, ms: 20_000 })).toBe(true);
    expect(isBetter({ guessed: 8, ms: 19_000 }, { guessed: 8, ms: 20_000 })).toBe(true);
    expect(isBetter({ guessed: 8, ms: 21_000 }, { guessed: 8, ms: 20_000 })).toBe(false);
    expect(isBetter({ guessed: 0, ms: 1 }, null)).toBe(true);
  });

  it("adds song times and penalties", () => {
    expect(runSeconds([{ seconds: 1.5, penalty: 0 }, { seconds: 2, penalty: 7 }])).toBe(10.5);
  });

  it("formats with the locale's decimal mark, flooring", () => {
    expect(formatRunTime(17.349, 2, "es")).toBe("17,34");
    expect(formatRunTime(17.349, 1, "en")).toBe("17.3");
    expect(formatRunTime(62.3, 2, "en")).toBe("1:02.30");
    expect(formatRunTime(0, 1, "en")).toBe("0.0");
  });
});
