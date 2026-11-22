import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Plays the first `limitSeconds` of an audio file, then stops and rewinds.
 * Progress is read from the real audio clock, so the bar never drifts.
 */
export function useClipPlayer(src: string, limitSeconds: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const limitRef = useRef(limitSeconds);
  limitRef.current = limitSeconds;

  useEffect(() => {
    const audio = new Audio(src);
    audio.preload = "auto";
    audioRef.current = audio;
    const onReady = () => setReady(true);
    const onEnded = () => stop();
    audio.addEventListener("canplay", onReady);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener("canplay", onReady);
      audio.removeEventListener("ended", onEnded);
      audio.src = "";
      audioRef.current = null;
    };
  }, [src]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setPlaying(false);
    setPosition(0);
  }, []);

  // Follow playback and cut it at the unlocked limit. requestAnimationFrame
  // drives the progress bar but stops running in background tabs, so the cut
  // also listens to `timeupdate` (which keeps firing there) and playback is
  // stopped outright when the tab is hidden.
  useEffect(() => {
    if (!playing) return;
    const audio = audioRef.current;
    if (!audio) return;
    const overLimit = () => audio.currentTime >= limitRef.current;
    let frame = requestAnimationFrame(function tick() {
      if (overLimit()) return stop();
      setPosition(audio.currentTime);
      frame = requestAnimationFrame(tick);
    });
    const onTimeUpdate = () => {
      if (overLimit()) stop();
    };
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    audio.addEventListener("timeupdate", onTimeUpdate);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playing, stop]);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) return stop();
    audio.currentTime = 0;
    audio.volume = volume;
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }, [playing, stop, volume]);

  return { ready, playing, position, toggle, stop, volume, setVolume };
}
