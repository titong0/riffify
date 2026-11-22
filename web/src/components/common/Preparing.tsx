import { t } from "../../i18n";

/** Shown while an artist's catalog is imported for the first time. */
const Preparing = () => (
  <div className="flex flex-col items-center justify-center gap-12 h-80">
    <div className="w-full max-w-2xl p-3 font-semibold text-on-notice bg-notice">{t.artist.preparingNotice}</div>
    <div className="animate-bounce">{t.artist.preparingWait}</div>
    <div className="animate-[spin_5s_infinite]">{t.artist.preparingWait}</div>
    <div className="animate-pulse">{t.artist.preparingWait}</div>
  </div>
);

export default Preparing;
