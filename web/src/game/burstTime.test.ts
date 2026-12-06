import { describe, expect, it } from "vitest";
import { formatRunTime, runSeconds, songPenalty } from "./burstTime";

describe("burst time", () => {
  it("charges each wrong guess and a pass", () => {
    expect(songPenalty("won", 0, 7)).toBe(0);
    expect(songPenalty("won", 2, 7)).toBe(14);
    expect(songPenalty("passed", 0, 7)).toBe(7);
    expect(songPenalty("passed", 1, 7)).toBe(14);
    expect(songPenalty("lost", 3, 7)).toBe(21);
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
