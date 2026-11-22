import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AiOutlineQuestion } from "react-icons/ai";
import { BsHeadphones, BsMusicNote } from "react-icons/bs";
import { GiMusicalNotes } from "react-icons/gi";
import { t } from "../../i18n";
import AlertDialogWrapper from "../common/AlertDialogWrapper";
import CTA from "../common/CTA";

const ICONS = [BsMusicNote, BsHeadphones, GiMusicalNotes];

export const Instructions = () => (
  <AlertDialog.Root>
    <AlertDialog.Trigger aria-label={t.game.howToPlay}>
      <AiOutlineQuestion size={20} />
    </AlertDialog.Trigger>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="bg-overlay animate-[fade-in_300ms] fixed inset-0 z-40" />
      <AlertDialog.Content className="h-72" aria-describedby={undefined}>
        <AlertDialogWrapper>
          <AlertDialog.Title className="my-2 text-2xl font-bold text-center">{t.game.howToPlay}</AlertDialog.Title>
          <div className="flex items-center h-full">
            <ul className="flex flex-col justify-around my-auto h-4/6">
              {t.game.rules.map((rule, i) => {
                const Icon = ICONS[i] ?? BsMusicNote;
                return (
                  <li key={rule} className="flex items-center gap-3">
                    <Icon size={40} className="shrink-0 text-accent" />
                    {rule}
                  </li>
                );
              })}
            </ul>
          </div>
          <AlertDialog.Action asChild>
            <CTA className="w-full p-1">{t.common.ok}</CTA>
          </AlertDialog.Action>
        </AlertDialogWrapper>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
);
