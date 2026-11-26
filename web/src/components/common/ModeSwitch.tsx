import { t } from "../../i18n";
import type { Mode } from "../../lib/pool";
import { ArtistLink, BurstLink } from "./ArtistLink";

const pill = (active: boolean) =>
  `px-3 py-1 border rounded-full whitespace-nowrap ${
    active ? "bg-ink text-surface border-ink" : "border-current opacity-70 hover:opacity-100"
  }`;

/**
 * Pills under the artist name. On the daily game: top songs, all songs and
 * burst mode. In burst mode: its top/all pools and a way back to the daily song.
 */
export function ModeSwitch({ slug, mode, burst = false }: { slug: string; mode: Mode; burst?: boolean }) {
  const Pool = burst ? BurstLink : ArtistLink;
  return (
    <div className="flex flex-wrap justify-center gap-2 text-xs sm:text-sm">
      {(["top", "all"] as const).map((value) => (
        <Pool key={value} slug={slug} mode={value} className={pill(value === mode)}>
          {t.artist.modes[value]}
        </Pool>
      ))}
      {burst ? (
        <ArtistLink slug={slug} mode={mode} className={pill(false)}>
          {t.burst.daily}
        </ArtistLink>
      ) : (
        <BurstLink slug={slug} mode={mode} className={pill(false)}>
          {t.artist.modes.burst}
        </BurstLink>
      )}
    </div>
  );
}
