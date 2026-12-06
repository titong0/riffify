/**
 * The old English site (the "riffify" Pages project) now only sends visitors
 * to the same page on Sacala, in English. Favorites and stats lived in that
 * domain's browser storage and don't come along.
 */
export const onRequest = ({ request }: { request: Request }) => {
  const from = new URL(request.url);
  const to = new URL(from.pathname + from.search, "https://sacala.pages.dev");
  to.searchParams.set("lang", "en");
  return Response.redirect(to.toString(), 301);
};
