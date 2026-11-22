import { en } from "./en";
import { es } from "./es";

/**
 * Copy for the site being built. `__BRAND__` is a build-time constant, so the
 * bundler keeps only one language.
 */
export const t = __BRAND__ === "sacala" ? es : en;
