import { describe, expect, it, vi } from "vitest";

vi.mock("../i18n", () => ({ locale: "en" }));
const { fold, matchRank } = await import("./text");

describe("matchRank", () => {
  const rank = (title: string, query: string) => matchRank(fold(title), fold(query));
  it("puts title starts first, then word starts, then the rest", () => {
    expect(rank("On Sight", "on s")).toBe(0);
    expect(rank("Closed On Sunday", "on s")).toBe(1);
    expect(rank("Moonsong", "on s")).toBeNull();
    expect(rank("Lemons", "on")).toBe(2);
    expect(rank("(Don't) Stop", "don")).toBe(1);
    expect(rank("Canción", "cancion")).toBe(0);
    expect(rank("x", "a.b")).toBeNull();
  });
});
