import type React from "react";
import { FiExternalLink } from "react-icons/fi";
import { t } from "../../i18n";
import type { Reveal } from "../../lib/trpc";
import Player from "../Game-thingies/Player";

const FULL_PREVIEW = [30] as const;

export default function SongSnippet({ reveal, audioUrl, title }: { reveal: Reveal; audioUrl: string; title: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center w-full gap-3">
      <h3 className="text-center">{title}</h3>
      <a href={reveal.deezerUrl} target="_blank" rel="noreferrer" className="w-full p-1 border border-transparent xs:border-line/20 xs:bg-hover">
        <div className="flex items-center w-full gap-3">
          <img
            className="object-cover rounded-box shrink-0 size-28 xs:size-36"
            width={150}
            height={150}
            referrerPolicy="no-referrer"
            src={reveal.coverUrl}
            alt=""
          />
          <div className="min-w-0 py-1">
            <h2 className="text-lg font-bold leading-snug break-words xs:text-xl">{reveal.title}</h2>
            <p>{reveal.albumTitle}</p>
            <p className="flex items-center gap-1 mt-2 text-sm text-faint">
              {t.result.listenOn} <FiExternalLink aria-hidden />
            </p>
          </div>
        </div>
      </a>
      <div className="w-full my-1">
        <Player src={audioUrl} clipSeconds={FULL_PREVIEW} unlockedSeconds={30} />
      </div>
    </div>
  );
}
