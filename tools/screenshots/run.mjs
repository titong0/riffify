import { chromium } from "playwright-core";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
// UI copy straight from the app (Node strips the TypeScript types), so the
// clicks below keep working when the wording changes.
import { en } from "../../web/src/i18n/en.ts";
import { es } from "../../web/src/i18n/es.ts";

const copy = { riffify: en, sacala: es };
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "tools/screenshots/out");
const browserPath =
  process.env.CHROMIUM_PATH ??
  path.join(process.env.HOME ?? "", ".cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell");
const brands = {
  riffify: process.env.RIFFIFY_URL ?? "http://127.0.0.1:5190",
  sacala: process.env.SACALA_URL ?? "http://127.0.0.1:5191",
};
const viewports = {
  "360x740": { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  "390x844": { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  "1280x800": { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};
const screens = [
  ["home", "Home", "/"],
  ["search", "Search results", "/search?q=queen"],
  ["no-results", "Search with no results", "/search?q=zzzzqqqq"],
  ["game", "Soda Stereo — top mode", "/artist/soda-stereo"],
  ["game-all", "Soda Stereo — all mode", "/artist/soda-stereo/all"],
  ["long-name", "Patricio Rey y sus Redonditos de Ricota", "/artist/patricio-rey-y-sus-redonditos-de-ricota"],
  ["combobox", "Soda Stereo — open song combobox", "/artist/soda-stereo"],
  ["long-combobox", "Long-name artist — open song combobox", "/artist/patricio-rey-y-sus-redonditos-de-ricota"],
  ["how-to", "How to play dialog", "/artist/soda-stereo"],
  ["stats", "Stats dialog", "/artist/soda-stereo"],
  ["result", "Lost game result dialog", "/artist/soda-stereo"],
  ["playlist", "Playlist", "/playlist"],
  ["funding", "Funding", "/funding"],
  ["invalid-artist", "Unknown artist link", "/artist/zzqqxx-not-an-artist"],
];
const argv = process.argv.slice(2);
function arg(name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}
if (arg("--riffify-url")) brands.riffify = arg("--riffify-url");
if (arg("--sacala-url")) brands.sacala = arg("--sacala-url");
const selectedBrands = arg("--brand") ? arg("--brand").split(",") : Object.keys(brands);
const selectedViews = arg("--viewports") ? arg("--viewports").split(",") : Object.keys(viewports);
const selectedScreens = arg("--only") ? arg("--only").split(",") : screens.map(([id]) => id);
const errors = [];
const captures = [];

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: browserPath });

async function ready(page, timeout = 20_000) {
  await page.waitForLoadState("domcontentloaded", { timeout }).catch(() => {});
  await page.locator("nav").waitFor({ state: "visible", timeout });
  // Vite's document response precedes React hydration; network-idle is a useful
  // additional settle point for ordinary routes, but artist polling can stay busy.
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready);
}
async function visit(page, base, route, timeout = 20_000) {
  await page.goto(new URL(route, base).href, { waitUntil: "domcontentloaded", timeout });
  await ready(page, timeout);
}
async function shot(page, brand, viewport, id, suffix = "", fullPage = false) {
  const name = `${id}${suffix}.png`;
  const dest = path.join(out, brand, viewport, name);
  await mkdir(path.dirname(dest), { recursive: true });
  await page.screenshot({ path: dest, fullPage });
  captures.push({ brand, viewport, screen: id, file: `${brand}/${viewport}/${name}`, fullPage });
}
async function capture(brand, viewportName, id, title, route) {
  const context = await browser.newContext({ ...viewports[viewportName], reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  try {
    await visit(page, brands[brand], route, id === "long-name" || id === "long-combobox" ? 65_000 : 25_000);
    if (id.startsWith("game") || id === "combobox" || id === "long-combobox" || id === "long-name" || id === "how-to" || id === "stats" || id === "result") {
      const timeout = id === "long-name" || id === "long-combobox" ? 60_000 : 15_000;
      await page.getByRole("combobox").waitFor({ state: "visible", timeout });
    }
    if (id === "combobox" || id === "long-combobox") {
      const input = page.getByRole("combobox");
      await input.click();
      await input.fill("a");
      await page.waitForTimeout(250);
    } else if (id === "how-to" || id === "stats") {
      const t = copy[brand];
      const label = id === "how-to" ? t.game.howToPlay : t.stats.open;
      await page.getByRole("button", { name: label, exact: true }).click();
      const title = id === "how-to" ? t.game.howToPlay : t.stats.title;
      await page.getByText(title, { exact: true }).waitFor({ state: "visible" });
    } else if (id === "result") {
      const t = copy[brand];
      // "Skip (+4s)" → match the part before the seconds.
      const skipLabel = t.game.skip("0").split("(")[0].trim();
      const skip = page.getByRole("button", { name: new RegExp(`^(${escapeRegExp(skipLabel)}|${escapeRegExp(t.game.noSkips)})`) });
      const skippedText = t.game.skipped;
      for (let i = 0; i < 3; i++) {
        if (await skip.isEnabled()) {
          const count = await page.getByText(skippedText, { exact: true }).count();
          await skip.click();
          await page.getByText(skippedText, { exact: true }).nth(count).waitFor({ state: "visible", timeout: 10_000 });
        }
        else break;
      }
      const input = page.getByRole("combobox");
      for (let i = 0; i < 2; i++) {
        await input.fill(i === 0 ? "a" : "e");
        const option = page.locator('[role="option"]').first();
        await option.waitFor({ state: "visible", timeout: 8_000 });
        await option.click();
        await Promise.all([
          page.waitForResponse((response) => response.url().includes("puzzle.guess"), { timeout: 10_000 }),
          page.getByRole("button", { name: t.game.guess, exact: true }).click(),
        ]);
      }
      const resultTitle = t.result.lost;
      await page.getByText(resultTitle, { exact: true }).waitFor({ state: "visible", timeout: 12_000 });
    }
    await page.addStyleTag({
      content: `*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0s!important;caret-color:transparent!important;scroll-behavior:auto!important}`,
    }).catch(() => {});
    await shot(page, brand, viewportName, id);
    if (["home", "search", "no-results", "game", "game-all", "long-name", "playlist", "funding"].includes(id)) {
      await shot(page, brand, viewportName, id, "-full", true);
    }
  } catch (error) {
    errors.push({ brand, viewport: viewportName, screen: id, message: String(error?.message ?? error) });
  } finally {
    await context.close();
  }
}

for (const brand of selectedBrands) {
  if (!brands[brand]) { errors.push({ brand, viewport: "-", screen: "-", message: "Unknown brand" }); continue; }
  for (const viewport of selectedViews) {
    if (!viewports[viewport]) { errors.push({ brand, viewport, screen: "-", message: "Unknown viewport" }); continue; }
    for (const [id, title, route] of screens) {
      if (selectedScreens.includes(id)) await capture(brand, viewport, id, title, route);
    }
  }
}
await browser.close();

// The report lists every screenshot on disk, not only this run's, so a partial
// run (--only, --brand, --viewports) refreshes some images without dropping the rest.
const onDisk = [];
for (const brand of Object.keys(brands)) {
  for (const viewport of Object.keys(viewports)) {
    for (const [id] of screens) {
      for (const [suffix, fullPage] of [["", false], ["-full", true]]) {
        const file = `${brand}/${viewport}/${id}${suffix}.png`;
        if (await access(path.join(out, file)).then(() => true, () => false)) {
          onDisk.push({ brand, viewport, screen: id, file, fullPage });
        }
      }
    }
  }
}
const cards = screens.map(([id, title]) => {
  const items = onDisk.filter((c) => c.screen === id).map((c) =>
    `<figure><figcaption>${escapeHtml(c.brand)} · ${escapeHtml(c.viewport)}${c.fullPage ? " · full page" : ""}</figcaption><a href="${c.file}"><img loading="lazy" src="${c.file}" alt="${escapeHtml(title)}"></a></figure>`,
  ).join("");
  const failed = errors.filter((e) => e.screen === id).map((e) =>
    `<p class="error">${escapeHtml(e.brand)} · ${escapeHtml(e.viewport)}: ${escapeHtml(e.message)}</p>`,
  ).join("");
  return `<section><h2>${escapeHtml(title)}</h2><div class="grid">${items}</div>${failed}</section>`;
}).join("");
const errorsHtml = errors.filter((e) => !screens.some(([id]) => id === e.screen)).map((e) =>
  `<li>${escapeHtml(e.brand)} · ${escapeHtml(e.viewport)} · ${escapeHtml(e.screen)}: ${escapeHtml(e.message)}</li>`,
).join("");
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Riffify / Sacala design review</title><style>
body{font:14px system-ui,sans-serif;margin:24px;background:#15121c;color:#f6f2fa}h1{margin-bottom:8px}h2{font-size:20px;margin:0 0 12px}section{margin:28px 0;padding:18px;background:#211c29;border-radius:12px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}figure{margin:0;min-width:0}figcaption{padding:6px 0;color:#c9bfd2;font-size:12px}img{width:100%;height:auto;display:block;border:1px solid #554b60;border-radius:5px;background:#fff}.error{color:#ff8f8f;overflow-wrap:anywhere}a{color:inherit}
</style></head><body><h1>Riffify / Sacala design review</h1><p>${onDisk.length} screenshots (${captures.length} taken in the last run, ${new Date().toISOString()}) · ${errors.length} errors</p>${cards}${errorsHtml ? `<section><h2>Errors</h2><ul>${errorsHtml}</ul></section>` : ""}</body></html>`;
await writeFile(path.join(out, "index.html"), html);
console.log(`Screenshots: ${captures.length}; errors: ${errors.length}`);
console.log(`Report: ${path.join(out, "index.html")}`);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
