import { riffify } from "./riffify";
import { sacala } from "./sacala";
import type { BrandUI } from "./types";

export const brandUI: BrandUI = __BRAND__ === "sacala" ? sacala : riffify;
