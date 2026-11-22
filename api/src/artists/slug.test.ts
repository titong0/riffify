import { describe, expect, it } from "vitest";
import { candidate, isCandidateOf, slugify, slugToQuery } from "./slug";

describe("slugify", () => {
  it("folds accents, case and punctuation", () => {
    expect(slugify("Serú Girán")).toBe("seru-giran");
    expect(slugify("Patricio Rey y sus Redonditos de Ricota")).toBe("patricio-rey-y-sus-redonditos-de-ricota");
    expect(slugify("Tyler, The Creator")).toBe("tyler-the-creator");
    expect(slugify("Ms. Lauryn Hill")).toBe("ms-lauryn-hill");
    expect(slugify("AC/DC")).toBe("ac-dc");
    expect(slugify("  C. Tangana!! ")).toBe("c-tangana");
  });

  it("keeps non-Latin letters and numbers", () => {
    expect(slugify("米津玄師")).toBe("米津玄師");
    expect(slugify("blink-182")).toBe("blink-182");
  });

  it("never returns an empty slug", () => {
    expect(slugify("!!!")).toBe("artist");
  });

  it("cuts long names at a word boundary", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug.endsWith("word")).toBe(true);
  });
});

describe("candidates", () => {
  it("numbers homonyms from 2", () => {
    expect([1, 2, 3].map((n) => candidate("virus", n))).toEqual(["virus", "virus-2", "virus-3"]);
  });

  it("recognizes its own candidates only", () => {
    expect(isCandidateOf("virus", "virus")).toBe(true);
    expect(isCandidateOf("virus-2", "virus")).toBe(true);
    expect(isCandidateOf("virus-1", "virus")).toBe(false);
    expect(isCandidateOf("virus-band", "virus")).toBe(false);
    expect(isCandidateOf("blink-182", "blink")).toBe(true);
    expect(isCandidateOf("blink-182", "blink-182")).toBe(true);
  });

  it("turns a slug back into search text", () => {
    expect(slugToQuery("soda-stereo")).toBe("soda stereo");
    expect(slugToQuery("virus-2")).toBe("virus");
  });
});
