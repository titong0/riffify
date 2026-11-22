import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { BsCheck, BsTwitterX } from "react-icons/bs";
import { MdContentCopy } from "react-icons/md";
import { site } from "../../brand/site";
import { t } from "../../i18n";
import { formatSeconds } from "../../lib/text";
import { artistPath } from "../common/ArtistLink";
import type { Attempt } from "../../lib/storage";
import type { Puzzle, Reveal } from "../../lib/trpc";
import AlertDialogWrapper from "../common/AlertDialogWrapper";
import CTA from "../common/CTA";
import PlayAllLink from "./PlayAllLink";
import SongSnippet from "./SongSnippet";

type WinningScreenProps = { puzzle: Puzzle; attempts: Attempt[]; reveal: Reveal };

const WinningScreen = ({ puzzle, attempts, reveal }: WinningScreenProps) => {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const share = shareText(puzzle, attempts);
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="bg-overlay animate-[fade-in_300ms] fixed inset-0 z-40" />
        <AlertDialog.Content aria-describedby={undefined}>
          <AlertDialogWrapper>
            <AlertDialog.Title className="text-2xl font-bold text-center">{t.result.won}</AlertDialog.Title>
            <SongSnippet
              reveal={reveal}
              audioUrl={puzzle.audioUrl}
              title={
                <>
                  {t.result.guessedIn} <span className="font-bold">{attempts.length}</span>{" "}
                  {t.result.attempts(attempts.length)} ({secondsHeard(puzzle, attempts.length)})
                </>
              }
            />
            <div className="flex flex-wrap items-center w-full gap-3 py-3 border-t-4 border-ink justify-evenly">
              <a
                target="_blank"
                rel="noreferrer"
                href={`https://x.com/intent/post?${new URLSearchParams({ text: share.text, url: share.url })}`}
                className="flex items-center justify-around gap-3 p-1 px-2 text-white bg-black border rounded-2xl"
              >
                {t.result.share} <BsTwitterX size={16} />
              </a>
              <span>{squares(attempts, puzzle.rules.maxAttempts)}</span>
              <button
                aria-label={t.result.copy}
                onClick={async () => {
                  await navigator.clipboard.writeText(`${share.text}\n${share.url}`);
                  setCopied(true);
                }}
                className="p-2 text-white bg-black rounded-2xl"
              >
                {copied ? <BsCheck size={20} /> : <MdContentCopy size={20} />}
              </button>
            </div>
            <PlayAllLink puzzle={puzzle} />
            <AlertDialog.Cancel asChild>
              <CTA className="w-full p-2">{t.common.ok}</CTA>
            </AlertDialog.Cancel>
          </AlertDialogWrapper>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
};

function shareText(puzzle: Puzzle, attempts: Attempt[]) {
  const artist = puzzle.artist.name + (puzzle.pool.mode === "all" ? t.artist.allSuffix : "");
  return {
    text: t.result.shareText(
      artist,
      attempts.length,
      secondsHeard(puzzle, attempts.length),
      squares(attempts, puzzle.rules.maxAttempts),
    ),
    url: location.origin + artistPath(puzzle.artist.slug, puzzle.pool.mode),
  };
}

/** Audio unlocked on the winning attempt: "0.5s" on the first, "8s" on the last. */
function secondsHeard(puzzle: Puzzle, attempts: number): string {
  const { clipSeconds } = puzzle.rules;
  return formatSeconds(clipSeconds[attempts - 1] ?? clipSeconds.at(-1) ?? 0);
}

function squares(attempts: Attempt[], maxAttempts: number) {
  const { marks } = site;
  return attempts.map((a) => marks[a.type]).join("") + marks.unused.repeat(Math.max(0, maxAttempts - attempts.length));
}

export default WinningScreen;
