import { createFileRoute, Link } from "@tanstack/react-router";
import { t } from "../i18n";

export const Route = createFileRoute("/playlist")({
  component: () => (
    <div className="flex flex-col items-center gap-6 p-8 text-center">
      <img src="/head-scratch.png" alt="" className="w-24" />
      <h2 className="text-2xl font-bold">{t.playlist.title}</h2>
      <p>{t.playlist.body}</p>
      <Link to="/" className="px-6 py-2 border rounded-box border-current">
        {t.playlist.back}
      </Link>
    </div>
  ),
});
