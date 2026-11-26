import { Link } from "@tanstack/react-router";
import { t } from "../../i18n";

/** Shown for artist links that resolve to nothing. */
export function ArtistNotFound() {
  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold">{t.artist.notFoundTitle}</h2>
      <p>{t.artist.notFoundBody}</p>
      <Link to="/" className="px-6 py-2 border rounded-box border-current">
        {t.common.goHome}
      </Link>
    </div>
  );
}
