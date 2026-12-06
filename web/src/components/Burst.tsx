import { useEffect, useState } from "react";
import { AiOutlineLoading } from "react-icons/ai";
import { BsCheck, BsFillPlayFill, BsTwitterX } from "react-icons/bs";
import { MdCheck, MdContentCopy, MdPause } from "react-icons/md";
import { getVolume, setVolume, useBufferClip } from "../game/burstAudio";
import { formatRunTime, runSeconds } from "../game/burstTime";
import { useBurst, type Burst as BurstState, type BurstEvent, type BurstRound, type SongResult } from "../game/useBurst";
import { locale, t } from "../i18n";
import { formatSeconds } from "../lib/text";
import { errorMessage, type BurstSession, type SongOption } from "../lib/trpc";
import FailsDisplay from "./Game-thingies/FailsDisplay";
import Combobox from "./Game-thingies/Combobox";
import PlaytimeBar from "./Game-thingies/PlaytimeBar";
import { VolumeSlider } from "./Game-thingies/VolumeSlider";
import CTA from "./common/CTA";

/** Burst mode screen: an intro, the timed run, then the run's summary. */
const Burst = ({ session }: { session: BurstSession }) => {
  const burst = useBurst(session);
  return (
    <div className="flex flex-col items-center w-full gap-4 mt-2 mb-8">
      <div className="w-full max-w-lg">
        {burst.phase === "intro" ? (
          <Intro burst={burst} session={session} />
        ) : burst.phase === "done" ? (
          <Summary burst={burst} session={session} />
        ) : (
          <Run burst={burst} session={session} />
        )}
      </div>
    </div>
  );
};

type Props = { burst: BurstState; session: BurstSession };

/** A red record to press, the run's shape in one line, and the record to beat. */
const Intro = ({ burst }: Props) => (
  <section className="flex flex-col items-center gap-6 px-3 py-10 animate-[fade-in_300ms]">
    <button
      autoFocus
      type="button"
      onClick={burst.start}
      className="flex items-center justify-center rounded-full size-44 bg-accent text-on-accent transition
        shadow-[0_0_0_10px_var(--color-surface),0_0_0_11px_var(--color-line)]
        bg-[image:repeating-radial-gradient(circle,transparent_0_3px,rgb(255_255_255/0.08)_3px_4px)]
        hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-[14px] focus-visible:outline-accent"
    >
      <span className="text-lg font-extrabold tracking-[0.12em] pl-[0.12em] uppercase font-display">{t.burst.start}</span>
    </button>
    <p className="text-sm tracking-[0.3em] uppercase text-muted">{t.burst.shape(burst.rules.songs, burst.rules.maxAttempts)}</p>
    {burst.best && (
      <p className="text-sm tabular-nums">
        {t.burst.best} <b>{formatBest(burst.best, burst.rules.songs)}</b>
      </p>
    )}
  </section>
);

const Run = ({ burst, session }: Props) => {
  const { round, rules, view } = burst;
  return (
    <>
      <div className="flex items-baseline justify-between px-3 pb-1">
        <span className="font-bold tabular-nums">{t.burst.song(Math.min(burst.results.length + 1, rules.songs), rules.songs)}</span>
        <LiveClock burst={burst} />
        <span className="text-sm tabular-nums text-muted">
          {burst.best && `${t.burst.best} ${formatBest(burst.best, rules.songs)}`}
        </span>
      </div>
      {/* Remounts per event so the animation replays. */}
      <div className="relative h-8">{burst.event && <Flash key={burst.event.id} event={burst.event} />}</div>

      {!round ? (
        <div className="flex flex-col items-center gap-3 py-10">
          {burst.roundError ? (
            <>
              <p className="text-danger">{errorMessage(burst.roundError)}</p>
              <CTA className="px-6 py-2" onClick={burst.retry}>
                {t.common.tryAgain}
              </CTA>
            </>
          ) : (
            <>
              <AiOutlineLoading size={30} className="animate-spin" aria-hidden />
              <p>{t.burst.getReady}</p>
            </>
          )}
        </div>
      ) : (
        <>
          <FailsDisplay attempts={burst.attempts} maxAttempts={rules.maxAttempts} />
          <section className="flex flex-col gap-3 py-2">
            <ClipPlayer key={round.roundId} round={round} clipSeconds={rules.clipSeconds} unlockedSeconds={view.unlockedSeconds} />
            <Controls key={`controls-${round.roundId}`} burst={burst} options={session.options} />
          </section>
        </>
      )}
    </>
  );
};

const ClipPlayer = ({
  round,
  clipSeconds,
  unlockedSeconds,
}: {
  round: BurstRound;
  clipSeconds: readonly number[];
  unlockedSeconds: number;
}) => {
  const clip = useBufferClip(round.buffer, unlockedSeconds);
  const [volume, setLocalVolume] = useState(getVolume);

  // Alt+↑ (or Alt+I) plays or pauses, next to Alt+←/→ for more audio and pass.
  const { toggle } = clip;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || (e.code !== "ArrowUp" && e.code !== "KeyI")) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    };
    // Capture phase, ahead of the song box: downshift takes Alt+↑ as "pick the highlighted song".
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [toggle]);
  return (
    <div className="flex flex-col w-full gap-2 px-2">
      <PlaytimeBar clipSeconds={clipSeconds} unlockedSeconds={unlockedSeconds} position={clip.position} />
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="flex items-center gap-2 px-3 py-2 border border-current rounded-box hover:bg-hover"
          onClick={clip.toggle}
          aria-label={clip.playing ? t.game.pause : t.game.play}
          aria-keyshortcuts="Alt+ArrowUp Alt+I"
        >
          {clip.playing ? <MdPause size={20} aria-hidden /> : <BsFillPlayFill size={20} aria-hidden />}
          <Key>Alt ↑</Key>
        </button>
        {/* VolumeSlider lays itself out in grid columns 1 and 3. */}
        <div className="grid items-center grid-cols-[auto_0.5rem_auto]">
          <VolumeSlider
            volume={volume}
            setVolume={(v) => {
              setVolume(v);
              setLocalVolume(v);
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Picking a song from the list is the guess: no extra tap. */
const Controls = ({ burst, options }: { burst: BurstState; options: SongOption[] }) => {
  const [selected, setSelected] = useState<SongOption | null>(null);
  const { view } = burst;

  // Keyboards go straight to the song box; phones wait for a tap, so the keyboard doesn't cover the clip.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) document.getElementById("song-choose-input")?.focus();
  }, []);

  // Alt+← (or Alt+J) for more audio, Alt+→ (or Alt+L) to pass. I, J and L cover keyboards without arrows (and avoid Alt+D, the address bar).
  const { skip, pass } = burst;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const action = e.code === "ArrowLeft" || e.code === "KeyJ" ? skip : e.code === "ArrowRight" || e.code === "KeyL" ? pass : null;
      if (!action) return;
      // Alt+← is also the browser's "back".
      e.preventDefault();
      e.stopPropagation();
      action();
    };
    // Capture phase, ahead of the song box: downshift takes Alt+↑ as "pick the highlighted song".
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [skip, pass]);

  return (
    <div className="flex flex-col gap-2 px-2">
      <Combobox
        options={options}
        excludedIds={view.guessedIds}
        selected={selected}
        onSelect={(song) => {
          // A pick while the last one is being checked is dropped, not sent.
          if (song && burst.pending) return;
          setSelected(song);
          if (song) void burst.guess(song).then(() => setSelected(null));
        }}
        highlightFirst
      />
      {burst.error ? <p className="text-sm text-danger">{errorMessage(burst.error)}</p> : null}
      <div className="flex items-center justify-between w-full gap-2">
        <button
          className="flex items-center gap-2 px-3 py-2 border border-current rounded-box enabled:hover:bg-hover disabled:opacity-50"
          disabled={!view.canSkip || burst.pending}
          type="button"
          onClick={burst.skip}
          aria-keyshortcuts="Alt+ArrowLeft Alt+J"
        >
          <Key>Alt ←</Key>
          {view.canSkip && view.nextSkipSeconds
            ? t.burst.more(formatSeconds(view.nextSkipSeconds - view.unlockedSeconds))
            : t.game.noSkips}
        </button>
        <CTA
          className="flex items-center gap-2 px-6 py-2 w-fit"
          disabled={burst.pending}
          onClick={burst.pass}
          aria-keyshortcuts="Alt+ArrowRight Alt+L"
        >
          {burst.pending ? t.game.checking : t.burst.pass}
          <Key>Alt →</Key>
        </CTA>
      </div>
    </div>
  );
};

/** Shortcut hint, only where there is a keyboard. */
const Key = ({ children }: { children: string }) => (
  <kbd
    className="hidden [@media(pointer:fine)]:inline-flex items-center self-center translate-y-px px-1 py-0.5 text-[0.65rem] leading-none font-sans border border-current rounded-sm opacity-50"
    aria-hidden
  >
    {children}
  </kbd>
);

/** The run's time so far, penalties included, ticking on its own so the rest of the screen doesn't re-render. */
const LiveClock = ({ burst }: { burst: BurstState }) => {
  const done = runSeconds(burst.results);
  const [, setFrame] = useState(0);
  const { clock } = burst;
  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      setFrame((n) => n + 1);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [clock]);
  // Read at render time, so a new round never shows the last song's seconds twice.
  return (
    <span className="text-3xl font-bold tabular-nums" aria-label={t.burst.time}>
      {formatTime(done + (burst.round ? clock.seconds() : 0), 1)}
    </span>
  );
};

/** What just happened, briefly, while play goes on. */
const Flash = ({ event }: { event: BurstEvent }) => (
  <p className="absolute inset-0 flex items-center justify-center gap-2 font-bold animate-[pop_1600ms_forwards] pointer-events-none">
    {event.result.outcome === "won" ? (
      <span className="text-2xl text-ink">{formatTime(event.result.seconds, 2)} s</span>
    ) : (
      <span className="text-muted">
        {event.result.outcome === "passed" ? t.burst.passed : t.burst.missed}
        {event.result.reveal ? ` · ${event.result.reveal.title}` : ""}
        {event.result.outcome === "passed" && <Penalty seconds={event.result.penalty} />}
      </span>
    )}
  </p>
);

const Penalty = ({ seconds }: { seconds: number }) => <span className="ml-2 text-xl text-danger">+{seconds} s</span>;

const Summary = ({ burst, session }: Props) => {
  const time = runSeconds(burst.results);
  const guessed = burst.results.filter((r) => r.outcome === "won").length;
  const [copied, setCopied] = useState(false);
  const artist = session.artist.name + (session.pool.mode === "all" ? t.artist.allSuffix : "");
  const misses = burst.results.reduce((sum, r) => sum + r.misses, 0);
  const text = t.burst.shareText(artist, guessed, burst.results.length, formatTime(time, 2), misses);
  const url = location.origin + location.pathname;
  return (
    <section className="flex flex-col items-center gap-4 px-3 py-3 animate-[fade-in_300ms]">
      <p className="flex items-baseline gap-4 tabular-nums animate-[fade-in_600ms]">
        <span className="text-4xl font-bold text-accent">
          {guessed}/{burst.results.length}
        </span>
        <span className="text-6xl font-bold">{formatTime(time, 2)} s</span>
      </p>
      {burst.newBest ? (
        <p className="font-bold text-accent">{t.burst.newBest}</p>
      ) : (
        burst.best && (
          <p className="text-sm tabular-nums">
            {t.burst.best} <b>{formatBest(burst.best, burst.rules.songs)}</b>
          </p>
        )
      )}
      <div className="flex items-center gap-3">
        <a
          target="_blank"
          rel="noreferrer"
          href={`https://x.com/intent/post?${new URLSearchParams({ text, url })}`}
          className="flex items-center gap-3 p-1 px-3 text-white bg-black border rounded-2xl"
        >
          {t.result.share} <BsTwitterX size={16} />
        </a>
        <button
          aria-label={t.result.copy}
          onClick={async () => {
            await navigator.clipboard.writeText(`${text}\n${url}`);
            setCopied(true);
          }}
          className="p-2 text-white bg-black rounded-2xl"
        >
          {copied ? <BsCheck size={20} /> : <MdContentCopy size={20} />}
        </button>
      </div>
      <CTA autoFocus className="w-full p-3 text-lg font-bold" onClick={burst.start}>
        {t.burst.again}
      </CTA>
      <ol className="flex flex-col w-full gap-1">
        {burst.results.map((r) => (
          <li key={r.roundId} className="flex items-center gap-3 p-1 border border-line/20">
            {r.reveal ? (
              <img className="object-cover size-10 rounded-box shrink-0" src={r.reveal.coverUrl} referrerPolicy="no-referrer" alt="" />
            ) : (
              <span className="size-10 shrink-0 bg-hover rounded-box" />
            )}
            <a
              href={r.reveal?.deezerUrl}
              target="_blank"
              rel="noreferrer"
              className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
            >
              {r.reveal?.title ?? "…"}
            </a>
            <SongLine result={r} />
          </li>
        ))}
      </ol>
    </section>
  );
};

/** How a song went in the summary: its mark, its time and any penalty. */
const SongLine = ({ result }: { result: SongResult }) => {
  return (
    <span className="flex items-center gap-2 text-sm tabular-nums shrink-0">
      {result.outcome === "won" ? (
        <span className="flex items-center text-ink" aria-label={t.burst.onAttempt(result.attempt)}>
          <MdCheck size={18} aria-hidden />
          {result.attempt > 1 && <sub>{result.attempt}</sub>}
        </span>
      ) : (
        <span className="text-muted">{result.outcome === "lost" ? t.burst.missed : t.burst.passed}</span>
      )}
      <span>{formatTime(result.seconds, 2)} s</span>
      {result.penalty > 0 && <span className="text-danger">+{result.penalty}</span>}
    </span>
  );
};

function formatBest(best: { guessed: number; ms: number }, songs: number) {
  return `${best.guessed}/${songs} · ${formatTime(best.ms / 1000, 2)} s`;
}

function formatTime(seconds: number, digits: 1 | 2) {
  return formatRunTime(seconds, digits, locale);
}

export default Burst;
