import { describe, expect, it } from "vitest";
import { groupSongs, type AlbumTrack } from "./build";
import { pickOriginals, type AiRunner } from "./curate";

const album = { id: 1, title: "Album", record_type: "album", cover_medium: "c.jpg" };
let nextId = 1;
const track = (title: string, isrc: string): AlbumTrack => ({
  id: nextId++,
  readable: true,
  title,
  title_short: title,
  title_version: "",
  duration: 200,
  rank: 1,
  preview: "https://preview",
  isrc,
  artist: { id: 9 },
  album,
});

/** Two songs with two recordings each, plus one with a single recording (never asked). */
const groups = groupSongs(9, [track("One", "A1"), track("One", "A2"), track("Two", "B1"), track("Two", "B2"), track("Solo", "C1")]);
const indexOf = (title: string) => groups.findIndex((g) => g.recordings[0]!.title === title);

const answering = (content: string): AiRunner & { inputs: Record<string, unknown>[] } => {
  const inputs: Record<string, unknown>[] = [];
  return {
    inputs,
    run: async (_model, input) => {
      inputs.push(input);
      return { choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5, neurons: 1.5 } };
    },
  };
};

describe("pickOriginals", () => {
  it("asks only about songs with several recordings and maps picks back", async () => {
    const ai = answering('{"picks":[{"song":0,"version":1},{"song":1,"version":0}]}');
    const result = await pickOriginals(ai, "Band", groups);
    expect(result.asked).toBe(2);
    expect(result.complete).toBe(true);
    expect(result.usage.neurons).toBe(1.5);
    const prompt = JSON.stringify(ai.inputs[0]);
    expect(prompt).not.toContain("Solo");
    expect(ai.inputs[0]).toMatchObject({ reasoning_effort: "none", temperature: 0 });
    // Batch order follows group order, skipping single-recording songs.
    const asked = groups.flatMap((g, i) => (g.recordings.length > 1 ? [i] : []));
    expect(result.picks).toEqual(new Map([[asked[0]!, 1], [asked[1]!, 0]]));
    expect(indexOf("Solo")).toBeGreaterThanOrEqual(0);
  });

  it("ignores out-of-range picks and flags missing ones", async () => {
    const result = await pickOriginals(answering('{"picks":[{"song":0,"version":7}]}'), "Band", groups);
    expect(result.picks.size).toBe(0);
    expect(result.complete).toBe(false);
  });

  it("never throws: bad JSON, errors and timeouts fall back to the rules", async () => {
    const bad = await pickOriginals(answering("sorry, no"), "Band", groups);
    expect(bad).toMatchObject({ complete: false, picks: new Map() });

    const failing: AiRunner = { run: () => Promise.reject(new Error("boom")) };
    expect((await pickOriginals(failing, "Band", groups)).complete).toBe(false);

    const slow: AiRunner = { run: () => new Promise(() => {}) };
    expect((await pickOriginals(slow, "Band", groups, { timeoutMs: 10 })).complete).toBe(false);
  });

  it("does not call the model when every song has one recording", async () => {
    const ai = answering("{}");
    const result = await pickOriginals(ai, "Band", groupSongs(9, [track("Solo", "Z")]));
    expect(ai.inputs).toHaveLength(0);
    expect(result).toMatchObject({ asked: 0, complete: true });
  });
});
