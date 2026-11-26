import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { BRANDS, parseBrandId, type BrandConfig } from "./src/brand/config.ts";

/**
 * One codebase, one build per brand: `BRAND=sacala vite build` writes dist/sacala.
 * `__BRAND__` becomes a constant, so each bundle only keeps its own copy and UI.
 */
const brand = BRANDS[parseBrandId(process.env.BRAND)];

export default defineConfig({
  define: { __BRAND__: JSON.stringify(brand.id) },
  // Separate dependency caches: Riffify and Sacala dev servers run side by side and
  // would otherwise overwrite each other's pre-bundled deps ("Outdated Optimize Dep").
  cacheDir: `node_modules/.vite/${brand.id}`,
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss(), brandHtml(brand)],
  build: { outDir: `dist/${brand.id}`, emptyOutDir: true },
  server: {
    // Riffify on 5190, Sacala on 5191 (5173 belongs to another project on this host).
    port: brand.id === "sacala" ? 5191 : 5190,
    strictPort: true,
    // In production `/api` goes through the Pages Function + service binding;
    // in dev, straight to `wrangler dev` of the API worker.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
});

/**
 * Fills index.html's <head> (title, Open Graph, icons, fonts) for the brand, and in production
 * builds adds the Cloudflare Web Analytics beacon so the dev servers don't count as visits.
 */
function brandHtml(brand: BrandConfig): Plugin {
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const sister = BRANDS[brand.sister.id];
  const head = [
    `<title>${escape(brand.name)}</title>`,
    `<meta name="description" content="${escape(brand.description)}" />`,
    `<meta property="og:title" content="${escape(brand.ogTitle)}" />`,
    `<meta property="og:description" content="${escape(brand.ogDescription)}" />`,
    `<meta property="og:image" content="${brand.siteUrl}${brand.ogImage}" />`,
    `<meta property="og:site_name" content="${escape(brand.name)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="theme-color" content="${brand.themeColor}" />`,
    `<link rel="alternate" hreflang="${brand.locale}" href="${brand.siteUrl}/" />`,
    `<link rel="alternate" hreflang="${sister.locale}" href="${sister.siteUrl}/" />`,
    brand.icons.svg && `<link rel="icon" type="image/svg+xml" href="${brand.icons.svg}" />`,
    brand.icons.png32 && `<link rel="icon" type="image/png" sizes="32x32" href="${brand.icons.png32}" />`,
    brand.icons.png16 && `<link rel="icon" type="image/png" sizes="16x16" href="${brand.icons.png16}" />`,
    brand.icons.apple && `<link rel="apple-touch-icon" sizes="180x180" href="${brand.icons.apple}" />`,
    `<link rel="preconnect" href="https://fonts.googleapis.com" />`,
    `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />`,
    `<link rel="stylesheet" href="${brand.fontsHref}" />`,
  ].filter(Boolean);

  return {
    name: "brand-html",
    transformIndexHtml(html, ctx) {
      const beacon = ctx.server
        ? []
        : [
            `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${brand.analyticsToken}"}'></script>`,
          ];
      return html
        .replace("%BRAND_ID%", brand.id)
        .replace("%BRAND_LANG%", brand.locale)
        .replace("<!-- brand-head -->", [...head, ...beacon].join("\n    "));
    },
  };
}
