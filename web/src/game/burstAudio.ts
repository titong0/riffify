import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Burst mode audio. Rounds are preloaded and decoded ahead of time with Web
 * Audio, so a new song plays the moment it's shown, and plays by itself: one
 * tap on "start" unlocks the audio context for the whole run, which plain
 * <audio> elements can't do on iOS (each one needs its own tap).
 */

/** Enough of the preview for the longest clip (about 12 s of a 128 kbps MP3). */
const PRELOAD_BYTES = 196_608;

let context: AudioContext | null = null;
let output: GainNode | null = null;

function audio() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0.6;
    output.connect(context.destination);
  }
  return { context, output: output! };
}

/** Call from a tap: lets later rounds play without one. */
export function unlockAudio() {
  // iOS otherwise mutes Web Audio with the ringer switch, unlike <audio>.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  void audio().context.resume();
}

export function setVolume(volume: number) {
  audio().output.gain.value = volume;
}

export function getVolume() {
  return output?.gain.value ?? 0.6;
}

/**
 * Fetches the start of a preview and decodes it. Decoding a cut MP3 works in
 * every engine we've seen; if one refuses, the whole file is fetched instead.
 */
export async function loadClip(url: string): Promise<AudioBuffer> {
  const { context } = audio();
  const partial = await fetch(url, { headers: { range: `bytes=0-${PRELOAD_BYTES - 1}` } });
  if (!partial.ok) throw new Error(`Audio failed (${partial.status})`);
  try {
    return await context.decodeAudioData(await partial.arrayBuffer());
  } catch {
    const full = await fetch(url);
    if (!full.ok) throw new Error(`Audio failed (${full.status})`);
    return context.decodeAudioData(await full.arrayBuffer());
  }
}

/**
 * Plays the first `limitSeconds` of a buffer. Starts by itself when mounted
 * and again whenever more audio is unlocked, so a skip or a miss is followed
 * by the longer clip straight away.
 */
export function useBufferClip(buffer: AudioBuffer, limitSeconds: number) {
  const source = useRef<AudioBufferSourceNode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);

  const stop = useCallback(() => {
    const node = source.current;
    source.current = null;
    if (node) {
      node.onended = null;
      node.stop();
    }
    setPlaying(false);
    setPosition(0);
  }, []);

  const play = useCallback(() => {
    stop();
    const { context, output } = audio();
    // iOS suspends the context after a call, Siri or another app's audio.
    if (context.state !== "running") void context.resume();
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(output);
    const startedAt = context.currentTime;
    const length = Math.min(limitSeconds, buffer.duration);
    node.start(startedAt, 0, length);
    node.onended = () => {
      if (source.current === node) stop();
    };
    source.current = node;
    setPlaying(true);
    let frame = requestAnimationFrame(function tick() {
      if (source.current !== node) return cancelAnimationFrame(frame);
      setPosition(Math.min(length, context.currentTime - startedAt));
      frame = requestAnimationFrame(tick);
    });
  }, [buffer, limitSeconds, stop]);

  useEffect(() => {
    play();
    return stop;
  }, [play, stop]);

  // Nothing plays in a hidden tab (the run clock keeps going, so be quick).
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (context && context.state !== "running") void context.resume();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [stop]);

  // Asks the audio itself, so a key pressed right after another never acts on stale state.
  const toggle = useCallback(() => (source.current ? stop() : play()), [play, stop]);

  return { playing, position, toggle };
}
