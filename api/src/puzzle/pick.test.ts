import { describe, expect, it } from "vitest";
import { pickTrack } from "./pick";

describe("pickTrack", () => {
  it("never repeats until the pool is exhausted", () => {
    const pool = [1, 2, 3, 4];
    const history: number[] = [];
    for (let i = 0; i < pool.length; i++) history.unshift(pickTrack(pool, history));
    expect([...history].sort()).toEqual(pool);
  });

  it("avoids the most recent half once exhausted", () => {
    for (let i = 0; i < 50; i++) {
      expect([1, 2]).toContain(pickTrack([1, 2, 3, 4], [4, 3, 2, 1]));
    }
  });

  it("includes songs added after the pool was exhausted", () => {
    expect(pickTrack([1, 2, 3, 5], [3, 2, 1])).toBe(5);
  });

  it("rejects empty pools", () => {
    expect(() => pickTrack([], [])).toThrow();
  });
});
