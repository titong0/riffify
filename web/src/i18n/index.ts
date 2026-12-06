import { en } from "./en";
import { es } from "./es";
import { guessLang, isLang, LANG_COOKIE, readLangCookie, type Lang } from "./lang";

const ONE_YEAR = 60 * 60 * 24 * 365;

function saveLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; Max-Age=${ONE_YEAR}; Path=/; SameSite=Lax`;
}

/**
 * Picks the language once, on startup, and remembers it. On a first visit it's
 * guessed from the browser's languages: Spanish if any of them is Spanish,
 * English otherwise. `?lang=` in the URL wins, for links that should open in a
 * given language.
 */
export function resolveLang(): Lang {
  const url = new URL(location.href);
  const fromUrl = url.searchParams.get("lang");
  if (isLang(fromUrl)) {
    saveLang(fromUrl);
    url.searchParams.delete("lang");
    history.replaceState(history.state, "", url);
    return fromUrl;
  }
  const saved = readLangCookie(document.cookie);
  if (saved) return saved;
  const guessed = guessLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
  saveLang(guessed);
  return guessed;
}

/** Switches language. Copy is picked once at startup, so the page reloads. */
export function switchLang(lang: Lang) {
  saveLang(lang);
  location.reload();
}

/**
 * The visitor's language and its copy, chosen once when the app loads;
 * switching languages reloads the page.
 */
export const lang = resolveLang();
document.documentElement.lang = lang;
export const t = lang === "en" ? en : es;
/** BCP 47 tag for number formatting. */
export const locale = lang;
