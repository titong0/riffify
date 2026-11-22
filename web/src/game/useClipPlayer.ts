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

  // Follow playback and cut it at the unlocked limit.
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.currentTime >= limitRef.current) return stop();
      setPosition(audio.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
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
