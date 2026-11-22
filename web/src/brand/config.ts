/**
 * Per-site settings. The web app is built once per brand (`BRAND=sacala vite build`);
 * each build is deployed to its own Cloudflare Pages project and talks to the same API.
 *
 * Pure data: imported by vite.config.ts (to write <head>) and by the app.
 */

export const BRAND_IDS = ["riffify", "sacala"] as const;
export type BrandId = (typeof BRAND_IDS)[number];

export interface BrandConfig {
  id: BrandId;
  name: string;
  /** BCP 47 tag; drives <html lang> and number formatting. */
  locale: string;
  siteUrl: string;
  description: string;
  ogDescription: string;
  /** Path under `public/`. */
  ogImage: string;
  themeColor: string;
  fontsHref: string;
  icons: { svg?: string; png32?: string; png16?: string; apple?: string };
  /** The same game in another language. */
  sister: { id: BrandId; label: string };
  /** Emoji per attempt in the shareable result line. */
  marks: { skip: string; fail: string; success: string; unused: string };
}

export const BRANDS: Record<BrandId, BrandConfig> = {
  riffify: {
    id: "riffify",
    name: "Riffify",
    locale: "en",
    siteUrl: "https://riffify.pages.dev",
    description: "Riffify - Play heardle for any artist you want",
    ogDescription: "Guess the song of the day with as few seconds as possible. Choose any artist and start playing.",
    ogImage: "/riffify/cover.png",
    themeColor: "#332B47",
    fontsHref: "https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;500;700&display=swap",
    icons: {
      png32: "/riffify/favicon-32x32.png",
      png16: "/riffify/favicon-16x16.png",
      apple: "/riffify/apple-touch-icon.png",
    },
    sister: { id: "sacala", label: "Español" },
    marks: { skip: "⬛", fail: "🟥", success: "🟩", unused: "⬜" },
  },
  sacala: {
    id: "sacala",
    name: "Sacala",
    locale: "es-AR",
    siteUrl: "https://sacala.pages.dev",
    description: "Sacala - Adiviná la canción del día de cualquier artista",
    ogDescription:
      "Sacá la canción del día con la menor cantidad de segundos posible. Elegí cualquier artista y jugá.",
    ogImage: "/sacala/cover.png",
    themeColor: "#BC002D",
    fontsHref:
      "https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap",
    icons: { svg: "/sacala/favicon.svg", apple: "/sacala/apple-touch-icon.png" },
    sister: { id: "riffify", label: "English" },
    // ⭕ right, ❌ wrong, like a corrected answer sheet.
    marks: { skip: "➖", fail: "❌", success: "⭕", unused: "⬜" },
  },
};

export function parseBrandId(value: string | undefined): BrandId {
  const id = value ?? "riffify";
  if (!(BRAND_IDS as readonly string[]).includes(id)) {
    throw new Error(`Unknown BRAND "${id}"; expected one of ${BRAND_IDS.join(", ")}`);
  }
  return id as BrandId;
}
