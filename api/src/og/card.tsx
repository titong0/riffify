import { GoogleFont, ImageResponse } from "@cf-wasm/og/workerd";
import type { CSSProperties } from "react";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

export type Brand = "riffify" | "sacala";
export type Mode = "top" | "all";

export interface CardInput {
  brand: Brand;
  mode: Mode;
  artistName: string;
  /** Artist photo as a data: URL (satori can't be trusted to fetch it). */
  picture: string | null;
}

/** Text on the cards. Kept here (not in the web i18n) because only the image uses it. */
const COPY = {
  riffify: { kicker: "TODAY'S SONG", modes: { top: "TOP SONGS", all: "ALL SONGS" } },
  sacala: { kicker: "LA CANCIÓN DE HOY", modes: { top: "HITS", all: "TODAS LAS CANCIONES" } },
} as const;

/** Long names get smaller type so they fit in three lines at most. */
function nameSize(name: string): number {
  if (name.length <= 12) return 92;
  if (name.length <= 22) return 76;
  if (name.length <= 36) return 60;
  return 48;
}

/** Share-preview image for an artist's game. No hint about today's song. */
export function renderArtistCard(input: CardInput): Promise<Response> {
  const copy = COPY[input.brand];
  const mode = copy.modes[input.mode];
  const text = `${input.artistName}${copy.kicker}${mode}SACALARIFFIFY·`;
  const props: CardProps = { artistName: input.artistName, picture: input.picture, brand: input.brand, kicker: copy.kicker, mode };
  const card = input.brand === "sacala" ? <SacalaCard {...props} /> : <RiffifyCard {...props} />;
  const fonts =
    input.brand === "sacala"
      ? [
          new GoogleFont("Shippori Mincho", { weight: 800, text }),
          new GoogleFont("Zen Kaku Gothic New", { weight: 500, text }),
        ]
      : [new GoogleFont("Libre Franklin", { weight: 700, text }), new GoogleFont("Libre Franklin", { weight: 500, text })];
  return ImageResponse.async(card, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts,
    headers: { "cache-control": "public, max-age=86400, s-maxage=604800" },
  });
}

type CardProps = Omit<CardInput, "mode"> & { kicker: string; mode: string };

const fill: CSSProperties = { display: "flex", width: "100%", height: "100%" };

function Photo({ picture, size, style }: { picture: string | null; size: number; style: CSSProperties }) {
  return picture ? (
    <img src={picture} width={size} height={size} style={{ objectFit: "cover", ...style }} />
  ) : (
    <div style={{ width: size, height: size, ...style }} />
  );
}

function SacalaCard({ artistName, picture, kicker, mode }: CardProps) {
  const ink = "#1c1a17";
  const red = "#bc002d";
  return (
    <div style={{ ...fill, position: "relative", backgroundColor: "#f7f3ea", color: ink, fontFamily: "Zen Kaku Gothic New" }}>
      <img src={SEIGAIHA} width={CARD_WIDTH} height={150} style={{ position: "absolute", left: 0, bottom: 0, opacity: 0.45 }} />
      <div style={{ position: "absolute", top: 28, left: 28, right: 28, bottom: 28, border: `1px solid ${ink}` }} />
      <div style={{ position: "absolute", top: 36, left: 36, right: 36, bottom: 36, border: "1px solid rgba(28,26,23,0.25)" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 64, padding: "0 90px", width: "100%" }}>
        <div
          style={{
            display: "flex",
            flexShrink: 0,
            padding: 14,
            borderRadius: 9999,
            backgroundColor: red,
            boxShadow: `0 0 0 14px #f7f3ea, 0 0 0 16px ${ink}`,
          }}
        >
          <Photo picture={picture} size={300} style={{ borderRadius: 9999, filter: "grayscale(1)" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, color: red, fontSize: 22, letterSpacing: 6 }}>
            <div style={{ width: 40, height: 2, backgroundColor: red }} />
            {`SACALA · ${kicker}`}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontFamily: "Shippori Mincho",
              fontWeight: 800,
              fontSize: nameSize(artistName),
              lineHeight: 1.08,
            }}
          >
            {artistName}
          </div>
          <div style={{ display: "flex", marginTop: 28 }}>
            <div style={{ display: "flex", padding: "8px 22px", borderRadius: 9999, backgroundColor: ink, color: "#fffdf8", fontSize: 22, letterSpacing: 2 }}>
              {mode}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RiffifyCard({ artistName, picture, kicker, mode }: CardProps) {
  return (
    <div
      style={{
        ...fill,
        alignItems: "center",
        gap: 64,
        padding: "0 90px",
        backgroundImage: "linear-gradient(to bottom, #332b47, #155e75)",
        color: "#f3f4f6",
        fontFamily: "Libre Franklin",
      }}
    >
      <div
        style={{
          display: "flex",
          flexShrink: 0,
          padding: 8,
          borderRadius: 32,
          backgroundImage: "linear-gradient(to right, #6366f1, #a855f7, #ec4899)",
        }}
      >
        <Photo picture={picture} size={320} style={{ borderRadius: 26 }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", fontSize: 24, fontWeight: 500, letterSpacing: 4, color: "#c4b5fd" }}>
          {`RIFFIFY · ${kicker}`}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontWeight: 700, fontSize: nameSize(artistName), lineHeight: 1.05 }}>
          {artistName}
        </div>
        <div style={{ display: "flex", marginTop: 30 }}>
          <div
            style={{
              display: "flex",
              padding: "10px 26px",
              borderRadius: 16,
              border: "2px solid #000",
              backgroundImage: "linear-gradient(to right, #6366f1, #a855f7, #ec4899)",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 2,
            }}
          >
            {mode}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Band of seigaiha waves (same tile as the site background), fading upward. */
const SEIGAIHA = (() => {
  const r = 32;
  const rows = [-r / 2, 0, r / 2, r, (3 * r) / 2]
    .flatMap((y, i) => (i % 2 === 0 ? [r] : [0, 2 * r]).map((x) => `<use href="#c" x="${x}" y="${y}"/>`))
    .join("");
  const rings = [29, 22.5, 16, 9.5].map((rr) => `<circle r="${rr}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="150">
<defs>
<g id="c"><circle r="${r}" fill="#f7f3ea"/><g fill="none" stroke="#bc002d" stroke-opacity="0.1" stroke-width="2">${rings}</g></g>
<pattern id="p" width="${2 * r}" height="${r}" patternUnits="userSpaceOnUse">${rows}</pattern>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0.85"/></linearGradient>
<mask id="m"><rect width="${CARD_WIDTH}" height="150" fill="url(#f)"/></mask>
</defs>
<rect width="${CARD_WIDTH}" height="150" fill="url(#p)" mask="url(#m)"/>
</svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
})();

/** Downloads an image and returns it as a data: URL, or null if it fails. */
export async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    const bytes = new Uint8Array(await res.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${type};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}
