import type { ComponentType } from "react";

/** Brand-specific pieces of UI; everything else is shared and themed with CSS tokens. */
export interface BrandUI {
  /** Small logo for the nav bar. */
  Logo: ComponentType<{ className?: string }>;
  /** Home page header. */
  Hero: ComponentType;
}
