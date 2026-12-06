/**
 * Site-wide settings. Pure data: imported by vite.config.ts (to write <head>)
 * and by the app.
 */
export const site = {
  name: "Sacala",
  url: "https://sacala.pages.dev",
  /** <head> defaults, before the app picks a language (and for link previews). */
  description: "Sacala · La canción de hoy",
  ogTitle: "Sacala",
  ogDescription: "La canción de hoy.",
  /** Path under `public/`. */
  ogImage: "/sacala/cover.png",
  themeColor: "#BC002D",
  fontsHref:
    "https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap",
  /** Cloudflare Web Analytics beacon token (public, it ships in the page's HTML). */
  analyticsToken: "85d4d904631542f68b7c8484ee369c4e",
  icons: { svg: "/sacala/favicon.svg", apple: "/sacala/apple-touch-icon.png" },
  /** Emoji per attempt in the shareable result line: ⭕ right, ❌ wrong, like a corrected answer sheet. */
  marks: { skip: "➖", fail: "❌", success: "⭕", unused: "⬜" },
} as const;
