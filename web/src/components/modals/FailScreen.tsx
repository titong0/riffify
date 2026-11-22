import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { t } from "../../i18n";
import type { Puzzle, Reveal } from "../../lib/trpc";
import AlertDialogWrapper from "../common/AlertDialogWrapper";
import CTA from "../common/CTA";
import PlayAllLink from "./PlayAllLink";
import SongSnippet from "./SongSnippet";

const FailScreen = ({ puzzle, reveal }: { puzzle: Puzzle; reveal: Reveal }) => {
  const [open, setOpen] = useState(true);
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="bg-overlay animate-[fade-in_300ms] fixed inset-0 z-40" />
        <AlertDialog.Content aria-describedby={undefined}>
          <AlertDialogWrapper>
            <AlertDialog.Title className="text-2xl font-bold text-center">{t.result.lost}</AlertDialog.Title>
            <SongSnippet reveal={reveal} audioUrl={puzzle.audioUrl} title={t.result.lostSubtitle} />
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

export default FailScreen;
