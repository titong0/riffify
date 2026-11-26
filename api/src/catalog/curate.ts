import { z } from "zod";
import { isrcYear, type SongGroup } from "./build";

/** Workers AI model that picks the original recording of each song. */
export const CURATION_MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";
/** Songs per request: keeps prompts small and lets big catalogs run in parallel. */
const BATCH_SIZE = 120;
const CONCURRENCY = 3;

/** The slice of the Workers AI binding we use, so this module stays free of Workers types. */
export interface AiRunner {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

const SYSTEM_PROMPT = `You pick versions for a song-guessing game. For each song of the artist you get its distinct recordings found on Deezer. Pick the original studio recording: the one from the studio album or single where the song was first released. Avoid live, unplugged, remix, demo, re-recorded and compilation-only versions unless no studio recording is listed. Each recording lists the releases it appears on (same recording). Deezer dates are often reissue dates; the registration year comes from the ISRC and is usually closer to the real recording year. Use your knowledge of the discography.
Answer JSON only: {"picks":[{"song":0,"version":1}]} with one entry per song.`;

const ResponseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1),
  usage: z
    .object({ prompt_tokens: z.number().optional(), completion_tokens: z.number().optional(), neurons: z.number().optional() })
    .optional(),
});
const PicksSchema = z.object({
  picks: z.array(z.object({ song: z.number().int(), version: z.number().int() })),
});

export interface CurationResult {
  /** Recording index per group index. */
  picks: Map<number, number>;
  /** Songs that had more than one recording. */
  asked: number;
  /** True when every request answered; false means some songs fell back to the default. */
  complete: boolean;
  usage: { promptTokens: number; completionTokens: number; neurons: number };
}

function describe(group: SongGroup, index: number): string {
  const lines = group.recordings.map((t, v) => {
    const releases = t.appearsOn
      .slice(0, 4)
      .map((a) => `"${a.title}" (${a.record_type}, ${a.release_date?.slice(0, 4) ?? "?"})`)
      .join(", ");
    const more = t.appearsOn.length > 4 ? ` and ${t.appearsOn.length - 4} more` : "";
    return `  ${v} | "${t.title}" | on ${releases}${more} | registered ${isrcYear(t.isrc) ?? "?"} | ${t.duration}s | popularity ${t.bestRank}`;
  });
  return `Song ${index}: ${group.recordings[0]!.title_short || group.recordings[0]!.title}\n${lines.join("\n")}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== null) clearTimeout(timer);
  });
}

/**
 * Asks the model which recording is the original for every song that has
 * more than one. Never throws: failed batches just leave their songs on the
 * default choice, and `complete` tells the caller to retry later.
 */
export async function pickOriginals(
  ai: AiRunner,
  artistName: string,
  groups: SongGroup[],
  { timeoutMs = 20_000 }: { timeoutMs?: number } = {},
): Promise<CurationResult> {
  const result: CurationResult = {
    picks: new Map(),
    asked: 0,
    complete: true,
    usage: { promptTokens: 0, completionTokens: 0, neurons: 0 },
  };
  const ambiguous = groups.flatMap((group, index) => (group.recordings.length > 1 ? [{ group, index }] : []));
  result.asked = ambiguous.length;
  if (ambiguous.length === 0) return result;

  const batches: (typeof ambiguous)[] = [];
  for (let i = 0; i < ambiguous.length; i += BATCH_SIZE) batches.push(ambiguous.slice(i, i + BATCH_SIZE));

  async function runBatch(batch: typeof ambiguous) {
    // Songs are numbered within the batch; map them back to group indexes.
    const prompt = `Artist: ${artistName}\n\n${batch.map((b, i) => describe(b.group, i)).join("\n")}`;
    const raw = await withTimeout(
      ai.run(CURATION_MODEL, {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        // No reasoning: in tests it was as accurate, 10x faster and deterministic.
        reasoning_effort: "none",
        response_format: { type: "json_object" },
        temperature: 0,
        max_tokens: 4096,
      }),
      timeoutMs,
    );
    const response = ResponseSchema.parse(raw);
    result.usage.promptTokens += response.usage?.prompt_tokens ?? 0;
    result.usage.completionTokens += response.usage?.completion_tokens ?? 0;
    result.usage.neurons += response.usage?.neurons ?? 0;
    const content = response.choices[0]!.message.content ?? "";
    const json = content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);
    const { picks } = PicksSchema.parse(JSON.parse(json));
    for (const { song, version } of picks) {
      const entry = batch[song];
      if (entry && version >= 0 && version < entry.group.recordings.length) result.picks.set(entry.index, version);
    }
    if (picks.length < batch.length) result.complete = false;
  }

  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, batches.length) }, async () => {
      while (next < batches.length) {
        const batch = batches[next++]!;
        try {
          await runBatch(batch);
        } catch (error) {
          result.complete = false;
          console.error(`curation for ${artistName} failed for ${batch.length} songs`, error);
        }
      }
    }),
  );
  return result;
}
