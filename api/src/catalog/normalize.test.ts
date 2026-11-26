import { describe, expect, it } from "vitest";
import { baseTitle, isVariant, titleKey, variantStem } from "./normalize";

describe("isVariant", () => {
  it.each([
    ["Persiana Americana (En Vivo)", ""],
    ["De Música Ligera", "(Live)"],
    ["Song - Remix", ""],
    ["Song (Acústico)", ""],
    ["Song [Demo]", ""],
    ["Song - Instrumental Version", ""],
    ["Lo Que Sangra Versión Remix", ""],
    ["No Necesito Verte -Candombe Mix", ""],
    ["Cae el Sol / Planta", ""],
    ["En Camino- Veranek Mix (SEP7IMO DIA)", ""],
  ])("flags %s %s", (title, version) => {
    expect(isVariant(title, version)).toBe(true);
  });

  it.each([
    ["Beat It", ""],
    ["Radio Ga Ga", ""],
    ["Sobrevivo", ""],
    ["Live Forever", ""],
    ["Special", ""],
    ["Song - Remastered 2011", ""],
    ["Song", "(Remasterizado)"],
  ])("keeps %s %s", (title, version) => {
    expect(isVariant(title, version)).toBe(false);
  });
});

describe("titleKey", () => {
  it("ignores accents, case, versions and features", () => {
    expect(titleKey("Canción Animal")).toBe(titleKey("cancion animal (Remastered)"));
    expect(titleKey("Song feat. Someone")).toBe("song");
    expect(titleKey("Song - Live at Wembley")).toBe("song");
    expect(titleKey("Pic Nic En El 4° B")).toBe(titleKey("Picnic En El 4º B"));
    expect(titleKey("Sobredosis De TV")).toBe(titleKey("Sobredosis de T.V."));
  });

  it("keeps different songs apart", () => {
    expect(titleKey("White Ferrari")).not.toBe(titleKey("White"));
  });

  it("falls back to the full title when it is all brackets", () => {
    expect(titleKey("(Untitled)")).toBe("untitled");
    expect(titleKey("Mi Canción")).toBe("micancion");
  });
});

describe("baseTitle", () => {
  it("strips decorations", () => {
    expect(baseTitle("Nada Personal (Remasterizado 2007) - En Vivo")).toBe("Nada Personal");
  });
});

describe("variantStem", () => {
  it("cuts unbracketed version notes", () => {
    expect(variantStem("En Camino- Veranek Mix (Remasterizado 2007)".replace(/\s*\(.*\)$/, ""))).toBe("En Camino");
    expect(variantStem("No Necesito Verte -Candombe Mix")).toBe("No Necesito Verte");
    expect(variantStem("Lo Que Sangra Versión Remix")).toBe("Lo Que Sangra");
    expect(variantStem("Song - Live")).toBe("Song");
  });

  it("leaves plain titles alone", () => {
    expect(variantStem("Beat It")).toBeNull();
    expect(variantStem("Signos")).toBeNull();
  });
});
