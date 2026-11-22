import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AiOutlineQuestionCircle } from "react-icons/ai";
import { t } from "../../i18n";
import AlertDialogWrapper from "../common/AlertDialogWrapper";
import CTA from "../common/CTA";

export const HeardleExplanationDisplay = () => (
  <AlertDialog.Root>
    <AlertDialog.Trigger aria-label={t.explainer.title}>
      <AiOutlineQuestionCircle className="absolute top-0 text-accent right-0" size={10} />
    </AlertDialog.Trigger>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="bg-overlay animate-[fade-in_300ms] fixed inset-0 z-40" />
      <AlertDialog.Content aria-describedby={undefined}>
        <AlertDialogWrapper>
          <AlertDialog.Title className="text-2xl font-bold text-center">{t.explainer.title}</AlertDialog.Title>
          <HeardleExplanation />
          <AlertDialog.Action asChild>
            <CTA className="w-full p-2">{t.common.ok}</CTA>
          </AlertDialog.Action>
        </AlertDialogWrapper>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
);

const HeardleExplanation = () => {
  const [daily, everyone, guess, compare] = t.explainer.items;
  return (
    <div className="w-full sm:px-4">
      <ul className="flex flex-col gap-3 pl-5 my-2 list-disc">
        <li>{daily}</li>
        <li>
          {everyone}{" "}
          <span className="p-1 underline text-accent decoration-accent">
            <span className="font-bold">{t.explainer.everyone}</span> {t.explainer.sameSong}
          </span>
        </li>
        <li>{guess}</li>
        <li>{compare}</li>
      </ul>
    </div>
  );
};
