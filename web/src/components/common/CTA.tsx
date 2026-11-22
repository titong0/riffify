import type React from "react";
import { twMerge } from "tailwind-merge";

type CTAProps = React.ComponentProps<"button">;

/** The gradient call-to-action look; also usable on links. */
export const ctaClass = `ml-auto text-on-accent transition border-2 border-line rounded-ui
  outline-offset-2 outline-line bg-linear-to-r hover:outline
  from-grad-1 via-grad-2 to-grad-3 active:brightness-75
  disabled:opacity-50 disabled:hover:outline-none`;

const CTA = ({ className, children, ...props }: CTAProps) => (
  <button type="button" {...props} className={twMerge(ctaClass, className)}>
    {children}
  </button>
);

export default CTA;
