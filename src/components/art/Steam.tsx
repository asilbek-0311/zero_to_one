"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Vapour over a hot dish: a 31 KB loop, white on black, laid over the still
 * picture with `screen`, so the page is complete without it. Plays only while
 * on screen; never with "reduce motion" or data saving. Source: design/motion.
 */
export function Steam({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!video || connection?.saveData) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const sync = () => {
      // Low Power Mode may refuse autoplay: the still picture simply stays.
      if (onScreen && !calm.matches) video.play().catch(() => undefined);
      else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });

    video.muted = true; // React leaves the attribute out of server HTML, and browsers only autoplay muted video.
    observer.observe(video);
    calm.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      calm.removeEventListener("change", sync);
      video.pause();
    };
  }, []);

  return (
    <video
      ref={ref}
      src="/media/steam.mp4"
      width={480}
      height={240}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      className={`pointer-events-none h-auto mix-blend-screen transition-opacity duration-700 ${playing ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}
