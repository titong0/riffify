import { t } from "../../i18n";
import type { Mode } from "../../lib/pool";
import { ArtistLink, BurstLink } from "./ArtistLink";

const tab = (active: boolean) =>
  `px-4 py-2 text-center font-display font-bold tracking-wide transition-colors ${
    active ? "bg-accent text-on-accent" : "bg-surface hover:bg-hover"
  }`;

const pill = (active: boolean) =>
  `px-3 py-0.5 border rounded-full whitespace-nowrap ${
    active ? "bg-ink text-surface border-ink" : "border-current opacity-60 hover:opacity-100"
  }`;

/**
 * Under the artist name: which game (the song of the day or burst) as two
 * tabs, then which songs it draws from (top or all) as small pills.
 */
export function ModeSwitch({ slug, mode, burst = false }: { slug: string; mode: Mode; burst?: boolean }) {
  const Pool = burst ? BurstLink : ArtistLink;
  return (
    <div className="flex flex-col items-center w-full gap-2">
      <nav className="grid w-full max-w-xs grid-cols-2 overflow-hidden text-sm border divide-x border-line divide-line rounded-box">
        <ArtistLink slug={slug} mode={mode} className={tab(!burst)}>
          {t.burst.daily}
        </ArtistLink>
        <BurstLink slug={slug} mode={mode} className={tab(burst)}>
          {t.artist.modes.burst}
        </BurstLink>
      </nav>
      <div className="flex justify-center gap-2 text-xs">
        {(["top", "all"] as const).map((value) => (
          <Pool key={value} slug={slug} mode={value} className={pill(value === mode)}>
            {t.artist.modes[value]}
          </Pool>
        ))}
      </div>
    </div>
  );
}
