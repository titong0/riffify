import { t } from "../../i18n";

export type ImportProgress = { done: number; total: number; etaSeconds: number };

/** Shown while an artist's catalog is imported for the first time. */
const Preparing = ({ progress }: { progress?: ImportProgress | null }) => (
  <div className="flex flex-col items-center justify-center gap-10 py-10 min-h-80">
    <div className="w-full max-w-2xl p-3 font-semibold text-on-notice bg-notice">{t.artist.preparingNotice}</div>
    {progress && progress.total > 0 ? (
      <div className="flex flex-col w-full max-w-md gap-2 px-4" aria-live="polite">
        <div
          className="w-full h-3 overflow-hidden border border-current rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.done}
        >
          <div
            className="h-full transition-[width] duration-700 bg-linear-to-r from-grad-1 via-grad-2 to-grad-3"
            style={{ width: `${Math.max(4, (progress.done / progress.total) * 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-sm">
          <span>{t.artist.preparingReleases(progress.done, progress.total)}</span>
          <span>{t.artist.preparingEta(progress.etaSeconds)}</span>
        </div>
      </div>
    ) : (
      <div className="animate-pulse">{t.artist.preparingWait}</div>
    )}
  </div>
);

export default Preparing;
