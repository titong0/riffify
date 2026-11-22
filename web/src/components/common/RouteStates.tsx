import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/trpc";

export function PendingScreen() {
  return <div className="flex justify-center p-12 animate-pulse">{t.common.loading}</div>;
}

export function ErrorScreen({ error, reset }: ErrorComponentProps) {
  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <img src="/head-scratch.png" alt="" className="w-20" />
      <h2 className="text-xl font-bold">{t.errors.generic}</h2>
      <p className="text-muted">{errorMessage(error)}</p>
      <div className="flex gap-2">
        <button onClick={reset} className="px-6 py-2 border rounded-box border-current">
          {t.common.tryAgain}
        </button>
        <Link to="/" className="px-6 py-2 border rounded-box border-current">
          {t.common.goHome}
        </Link>
      </div>
    </div>
  );
}

export function NotFoundScreen() {
  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold">{t.errors.nothingHere}</h2>
      <Link to="/" className="px-6 py-2 border rounded-box border-current">
        {t.common.goHome}
      </Link>
    </div>
  );
}
