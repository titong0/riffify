import { en } from "../../src/i18n/en";
import { es } from "../../src/i18n/es";

interface Env {
  API: Fetcher;
}

interface ArtistProfile {
  slug: string;
  name: string;
}

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Link previews for artist pages. WhatsApp, X and friends don't run
 * JavaScript, so the SPA's index.html is rewritten here with the artist's
 * name and a generated card (served by the API at /api/og/artist/...).
 * Both sites share this function; the brand comes from <html data-brand>.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, next, params }) => {
  const response = await next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;

  const [ref, modeParam] = Array.isArray(params.path) ? params.path : [];
  if (!ref) return response;
  const mode = modeParam === "all" ? "all" : "top";
  const origin = new URL(request.url).origin;

  let artist: ArtistProfile | null = null;
  try {
    const res = await env.API.fetch(new Request(`${origin}/api/meta/artist/${encodeURIComponent(ref)}`));
    if (res.ok) artist = await res.json<ArtistProfile>();
  } catch {
    // Without the artist the page still works; it just keeps the generic preview.
  }
  if (!artist) return response;
  const { slug, name } = artist;

  let brand: "riffify" | "sacala" = "riffify";
  const copy = () => (brand === "sacala" ? es : en);
  const title = () => copy().artist.pageTitle(name + (mode === "all" ? copy().artist.allSuffix : ""));
  const description = () => copy().og.artistDescription(name);
  const pageUrl = `${origin}/artist/${encodeURIComponent(slug)}${mode === "all" ? "/all" : ""}`;
  const image = () => `${origin}/api/og/artist/${encodeURIComponent(slug)}?brand=${brand}&mode=${mode}`;
  const setContent = (value: () => string): HTMLRewriterElementContentHandlers => ({
    element: (el) => {
      el.setAttribute("content", value());
    },
  });

  return new HTMLRewriter()
    .on("html", {
      element: (el) => {
        if (el.getAttribute("data-brand") === "sacala") brand = "sacala";
      },
    })
    .on("title", { element: (el) => void el.setInnerContent(title()) })
    .on('meta[name="description"]', setContent(description))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(description))
    .on('meta[property="og:image"]', setContent(image))
    .on("head", {
      element: (el) => {
        el.append(
          [
            `<meta property="og:url" content="${escape(pageUrl)}" />`,
            `<meta property="og:image:width" content="1200" />`,
            `<meta property="og:image:height" content="630" />`,
            `<meta property="og:image:alt" content="${escape(name)}" />`,
            `<link rel="canonical" href="${escape(pageUrl)}" />`,
          ].join(""),
          { html: true },
        );
      },
    })
    .transform(response);
};
