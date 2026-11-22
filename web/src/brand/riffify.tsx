import { HeardleExplanationDisplay } from "../components/modals/HeardleExplanation";
import { en } from "../i18n/en";
import type { BrandUI } from "./types";

const Logo = ({ className }: { className?: string }) => <img alt="Riffify" src="/riffify/logo.svg" className={className} />;

const Hero = () => {
  const { tagline } = en.home;
  return (
    <header className="px-4 my-8 text-center">
      <h1 className="flex items-center justify-center w-full gap-4 text-2xl font-medium">
        Riffify <Logo className="w-12" />
      </h1>
      <h2>
        {tagline.before}{" "}
        <span className="relative pr-2.5">
          {tagline.word}
          <HeardleExplanationDisplay />
        </span>{" "}
        {tagline.after} <span className="underline">{tagline.any}</span> {tagline.end}
      </h2>
    </header>
  );
};

export const riffify: BrandUI = { Logo, Hero };
