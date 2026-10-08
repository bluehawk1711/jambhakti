"use client";

/**
 * Singleton audio element — the only place the site touches HTMLMediaElement.
 *
 * Reacts to useSitePlayer: src follows the current queue entry, isPlaying
 * drives play()/pause(), seekRequest bumps trigger seeks, and media events
 * push progress/ended/failures back into the store. Pages never see the element.
 */

import { useEffect, useRef } from "react";

import { useSitePlayer } from "@/lib/site/store/useSitePlayer";

export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const queue = useSitePlayer((s) => s.queue);
  const index = useSitePlayer((s) => s.index);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const seekRequest = useSitePlayer((s) => s.seekRequest);
  const seekTarget = useSitePlayer((s) => s.seekTarget);
  const setProgress = useSitePlayer((s) => s.setProgress);
  const setEnded = useSitePlayer((s) => s.setEnded);
  const setFailed = useSitePlayer((s) => s.setFailed);

  const track = queue[index];

  // Load the current track. isPlaying is read via the store inside the
  // effect body's sibling effect below, so it isn't a dependency here.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!track?.url) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    if (audio.src !== track.url) {
      audio.src = track.url;
      audio.load();
    }
  }, [track?.url]);

  // Play/pause follows the store flag (after metadata is available).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track?.url) return;
    if (isPlaying) {
      const attempt = audio.play();
      if (attempt) {
        attempt.catch(() => {
          // Autoplay policy or decode failure — pause instead of a stuck spinner.
          useSitePlayer.getState().setFailed();
        });
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, track?.url]);

  // Seek requests are idempotent bumps (works for same-position seeks).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || seekRequest === 0) return;
    const apply = () => {
      audio.currentTime = seekTarget;
    };
    if (audio.readyState >= 1) apply();
    else audio.addEventListener("loadedmetadata", apply, { once: true });
    return () => audio.removeEventListener("loadedmetadata", apply);
  }, [seekRequest, seekTarget]);

  return (
    <audio
      ref={audioRef}
      preload="metadata"
      onTimeUpdate={(event) => {
        const el = event.currentTarget;
        setProgress(el.currentTime, el.duration || 0);
      }}
      onDurationChange={(event) => {
        const el = event.currentTarget;
        if (Number.isFinite(el.duration)) setProgress(el.currentTime, el.duration);
      }}
      onEnded={setEnded}
      onError={() => setFailed()}
      aria-hidden="true"
    />
  );
}
