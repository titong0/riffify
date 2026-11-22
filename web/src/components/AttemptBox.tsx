import type React from "react";
import { MdBlock, MdCheck, MdClear } from "react-icons/md";
import { t } from "../i18n";
import type { Attempt } from "../lib/storage";

const AttemptBox = ({ attempt }: { attempt: Attempt | undefined }) => {
  if (!attempt) return <div className="flex items-center w-full p-2 py-4 border border-current h-11" />;
  switch (attempt.type) {
    case "skip":
      return <AttemptLayout className="italic" icon={<MdBlock size={25} />} text={t.game.skipped} />;
    case "success":
      return <AttemptLayout className="font-bold bg-good text-on-good" icon={<MdCheck size={30} />} text={attempt.title} />;
    case "fail":
      return (
        <AttemptLayout
          className="bg-bad"
          icon={<MdClear size={30} />}
          text={<span className="max-w-full overflow-hidden whitespace-nowrap text-ellipsis">{attempt.title}</span>}
        />
      );
  }
};

type AttemptLayoutProps = { icon: React.ReactNode; text: React.ReactNode; className: string };

const AttemptLayout = ({ icon, text, className }: AttemptLayoutProps) => (
  <div
    className={`grid grid-cols-8 sm:grid-cols-12 items-center w-full border border-current h-11 px-2 animate-[fade-in_500ms] ${className}`}
  >
    <div className="col-start-1 col-end-2 w-fit">{icon}</div>
    <div className="flex col-start-2 col-span-full overflow-hidden">{text}</div>
  </div>
);

export default AttemptBox;
