import { describe, expect, it } from "vitest";
import { guessLang, readLangCookie } from "./lang";

describe("language", () => {
  it("goes Spanish when the browser lists Spanish anywhere", () => {
    expect(guessLang(["es-AR", "en"])).toBe("es");
    expect(guessLang(["en-US", "es"])).toBe("es");
    expect(guessLang(["en-US", "fr"])).toBe("en");
    expect(guessLang([])).toBe("en");
  });

  it("reads the cookie and ignores unknown values", () => {
    expect(readLangCookie("a=1; lang=en; b=2")).toBe("en");
    expect(readLangCookie("lang=es")).toBe("es");
    expect(readLangCookie("lang=fr")).toBeNull();
    expect(readLangCookie("slang=en")).toBeNull();
  });
});
