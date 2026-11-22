import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { BsBarChart } from "react-icons/bs";
import { poolKey } from "../../lib/pool";
import { loadStats } from "../../lib/storage";
import { t } from "../../i18n";
import type { Pool } from "../../lib/trpc";
import AlertDialogWrapper from "../common/AlertDialogWrapper";
import CTA from "../common/CTA";

export const ArtistStatsDisplay = ({ pool }: { pool: Pool }) => (
  <AlertDialog.Root>
    <AlertDialog.Trigger aria-label={t.stats.open}>
      <BsBarChart size={20} />
    </AlertDialog.Trigger>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="bg-overlay animate-[fade-in_300ms] fixed inset-0 z-40" />
      <AlertDialog.Content aria-describedby={undefined}>
        <AlertDialogWrapper>
          <AlertDialog.Title className="text-2xl font-bold text-center">
            {t.stats.title}
            {pool.mode === "all" ? t.artist.allSuffix : ""}
          </AlertDialog.Title>
          <Stats pool={pool} />
          <div className="h-6" />
          <AlertDialog.Action asChild>
            <CTA className="w-full p-1">{t.common.ok}</CTA>
          </AlertDialog.Action>
        </AlertDialogWrapper>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
);

const Stats = ({ pool }: { pool: Pool }) => {
  const [stats] = useState(() => loadStats(poolKey(pool)));
  if (!stats) return <div className="flex items-center h-full">{t.stats.empty}</div>;

  const totalWins = stats.attemptsToWin.reduce((a, b) => a + b, 0) || 1;
  const played = stats.wins + stats.losses;
  return (
    <div className="w-full h-full grid-cols-2 gap-8 sm:px-8 sm:grid min-h-96">
      <div className="h-60 sm:h-full">
        <h4 className="w-full text-center">{t.stats.attemptsNeeded}</h4>
        <div className="grid items-end w-full h-full grid-cols-5 gap-1 py-3">
          {stats.attemptsToWin.map((count, idx) => (
            <div className="flex flex-col items-center justify-end h-full" key={idx}>
              <div
                style={{ height: `${((100 * count) / totalWins + 10).toPrecision(3)}%` }}
                className="w-8 min-h-6 text-center bg-good text-on-good mb-1"
              >
                {count}
              </div>
              <div className="w-full text-center border-t">{idx + 1}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-around w-full pt-2 mt-4 border-t-4 sm:justify-start sm:flex-col">
        <div className="flex flex-col sm:flex-row sm:gap-1">
          {t.stats.won} <span>{stats.wins}</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:gap-1">
          {t.stats.lost} <span>{stats.losses}</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:gap-1">
          {t.stats.winRate} <span>{played ? Math.round((stats.wins * 100) / played) : 0}%</span>
        </div>
      </div>
    </div>
  );
};

export default ArtistStatsDisplay;
