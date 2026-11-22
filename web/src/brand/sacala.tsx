import { HeardleExplanationDisplay } from "../components/modals/HeardleExplanation";
import { es } from "../i18n/es";
import type { BrandUI } from "./types";

/** Red seal with an "S". */
const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" role="img" aria-label="Sacala" className={className}>
    <rect x="1" y="1" width="38" height="38" rx="5" fill="var(--color-accent)" />
    <rect x="4" y="4" width="32" height="32" rx="3" fill="none" stroke="#fff" strokeWidth="1" opacity="0.85" />
    <text x="20" y="29" fill="#fff" fontFamily="var(--font-display)" fontWeight="800" fontSize="26" textAnchor="middle">
      S
    </text>
  </svg>
);

/** A red record that doubles as a rising sun. */
const Disc = () => (
  <div
    aria-hidden
    className="relative flex items-center justify-center rounded-full size-32 sm:size-36 bg-accent shadow-[0_0_0_10px_var(--color-surface),0_0_0_11px_var(--color-line)]
      bg-[image:repeating-radial-gradient(circle,transparent_0_3px,rgb(255_255_255/0.08)_3px_4px)]"
  >
    <div className="flex items-center justify-center rounded-full size-11 bg-surface ring-1 ring-black/10">
      <div className="rounded-full size-1.5 bg-ink" />
    </div>
  </div>
);

const Hero = () => {
  const { tagline } = es.home;
  return (
    <header className="flex flex-col items-center px-4 my-10 text-center">
      <Disc />
      <h1 className="mt-8 text-5xl font-extrabold tracking-[0.35em] pl-[0.35em] font-display">SACALA</h1>
      <p className="flex items-center gap-3 mt-2 text-xs tracking-[0.4em] uppercase text-accent before:h-px before:w-10 before:bg-accent after:h-px after:w-10 after:bg-accent">
        {es.home.kicker}
      </p>
      <h2 className="mt-5 text-lg">
        {tagline.before}{" "}
        <span className="relative pr-3">
          {tagline.word}
          <HeardleExplanationDisplay />
        </span>{" "}
        {tagline.after}{" "}
        <span className="underline decoration-accent decoration-2 underline-offset-4">{tagline.any}</span>{" "}
        {tagline.end}
      </h2>
    </header>
  );
};

export const sacala: BrandUI = { Logo, Hero };
