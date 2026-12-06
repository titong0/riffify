import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { site } from "./src/site.ts";

export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss(), siteHtml()],
  server: {
    // 5173 belongs to another project on this host.
    port: 5190,
    strictPort: true,
    // In production `/api` goes through the Pages Function + service binding;
    // in dev, straight to `wrangler dev` of the API worker.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
});

/**
 * Fills index.html's <head> (title, Open Graph, icons, fonts), and in production
 * builds adds the Cloudflare Web Analytics beacon so the dev server doesn't count as visits.
 */
function siteHtml(): Plugin {
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const head = [
    `<title>${escape(site.name)}</title>`,
    `<meta name="description" content="${escape(site.description)}" />`,
    `<meta property="og:title" content="${escape(site.ogTitle)}" />`,
    `<meta property="og:description" content="${escape(site.ogDescription)}" />`,
    `<meta property="og:image" content="${site.url}${site.ogImage}" />`,
    `<meta property="og:site_name" content="${escape(site.name)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="theme-color" content="${site.themeColor}" />`,
    `<link rel="icon" type="image/svg+xml" href="${site.icons.svg}" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${site.icons.apple}" />`,
    `<link rel="preconnect" href="https://fonts.googleapis.com" />`,
    `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />`,
    `<link rel="stylesheet" href="${site.fontsHref}" />`,
  ];

  return {
    name: "site-html",
    transformIndexHtml(html, ctx) {
      const beacon = ctx.server
        ? []
        : [
            `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${site.analyticsToken}"}'></script>`,
          ];
      return html.replace("<!-- site-head -->", [...head, ...beacon].join("\n    "));
    },
  };
}
