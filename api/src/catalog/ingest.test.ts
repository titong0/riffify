import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, importProgress, refreshReason, releaseFingerprint } from "./ingest";

const now = new Date("2026-11-26T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
const row = (extra: Partial<Parameters<typeof refreshReason>[0]> = {}) => ({
  artistId: 1,
  status: "ready" as const,
  attempts: 1,
  error: null,
  startedAt: daysAgo(40),
  finishedAt: daysAgo(40),
  checkedAt: daysAgo(1),
  fingerprint: "abc",
  catalogVersion: CATALOG_VERSION,
  curation: "ai" as "ai" | "rules" | "pending" | null,
  progressDone: null as number | null,
  progressTotal: null as number | null,
  ...extra,
});

describe("refreshReason", () => {
  it("leaves fresh catalogs alone", () => {
    expect(refreshReason(row(), now)).toBeNull();
  });

  it("rebuilds catalogs made with older rules, including rows from before the column", () => {
    expect(refreshReason(row({ catalogVersion: 0, checkedAt: null }), now)).toBe("version");
  });

  it("retries the model a day after it failed", () => {
    expect(refreshReason(row({ curation: "rules", checkedAt: daysAgo(0.5) }), now)).toBeNull();
    expect(refreshReason(row({ curation: "rules", checkedAt: daysAgo(2) }), now)).toBe("recurate");
  });

  it("retries a catalog waiting for the model after a few minutes", () => {
    expect(refreshReason(row({ curation: "pending", checkedAt: daysAgo(0.001) }), now)).toBeNull();
    expect(refreshReason(row({ curation: "pending", checkedAt: daysAgo(0.01) }), now)).toBe("recurate");
  });

  it("checks Deezer for new releases once a month", () => {
    expect(refreshReason(row({ checkedAt: daysAgo(29) }), now)).toBeNull();
    expect(refreshReason(row({ checkedAt: daysAgo(31) }), now)).toBe("recheck");
  });

  it("waits while a refresh that was just claimed may still be running", () => {
    const justClaimed = new Date(now.getTime() - 10_000).toISOString();
    expect(refreshReason(row({ catalogVersion: 0, checkedAt: justClaimed }), now)).toBeNull();
  });
});

describe("releaseFingerprint", () => {
  it("ignores order and changes when a release appears", async () => {
    const a = await releaseFingerprint([{ id: 3 }, { id: 1 }]);
    expect(await releaseFingerprint([{ id: 1 }, { id: 3 }])).toBe(a);
    expect(await releaseFingerprint([{ id: 1 }, { id: 3 }, { id: 7 }])).not.toBe(a);
  });
});

describe("importProgress", () => {
  const startedSecondsAgo = (s: number) => new Date(now.getTime() - s * 1000).toISOString();

  it("is unknown until the release count is in", () => {
    expect(importProgress(row({ startedAt: startedSecondsAgo(1) }), now)).toBeNull();
  });

  it("guesses from the release count at first", () => {
    const p = importProgress(row({ startedAt: startedSecondsAgo(1), progressDone: 0, progressTotal: 80 }), now);
    expect(p).toEqual({ done: 0, total: 80, etaSeconds: 11 });
  });

  it("then follows the measured pace", () => {
    // 20 of 100 releases in 10 s: 40 s left, plus finishing.
    const p = importProgress(row({ startedAt: startedSecondsAgo(10), progressDone: 20, progressTotal: 100 }), now);
    expect(p).toEqual({ done: 20, total: 100, etaSeconds: 42 });
  });
});
