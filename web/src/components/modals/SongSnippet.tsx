import type React from "react";
import { t } from "../../i18n";
import type { Reveal } from "../../lib/trpc";
import Player from "../Game-thingies/Player";

const FULL_PREVIEW = [30] as const;

export default function SongSnippet({ reveal, audioUrl, title }: { reveal: Reveal; audioUrl: string; title: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center w-full gap-2 py-4 m-2">
      <h3>{title}</h3>
      <a href={reveal.deezerUrl} target="_blank" rel="noreferrer" className="w-full p-1 border border-transparent xs:border-line/20 xs:bg-hover">
        <div className="flex w-full gap-2 min-h-[100px]">
          <img className="rounded-box" width={150} height={150} referrerPolicy="no-referrer" src={reveal.coverUrl} alt="" />
          <div className="p-2">
            <h2 className="text-xl font-bold">{reveal.title}</h2>
            <p>{reveal.albumTitle}</p>
            <p className="mt-2 text-sm text-faint">{t.result.listenOn}</p>
          </div>
        </div>
      </a>
      <div className="w-full my-4">
        <Player src={audioUrl} clipSeconds={FULL_PREVIEW} unlockedSeconds={30} />
      </div>
    </div>
  );
}
