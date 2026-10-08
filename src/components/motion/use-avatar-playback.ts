import { useEffect, useState, type RefObject } from "react";

export function useAvatarPlayback(
  stageRef: RefObject<HTMLDivElement | null>,
  videoRef: RefObject<HTMLVideoElement | null>,
) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let disposed = false;
    let frame = 0;
    let revealed = false;
    let failed = false;
    const reveal = () => {
      if (!disposed) {
        revealed = true;
        setReady(true);
      }
    };
    const onPlaying = () => {
      if (revealed || frame) return;
      if ("requestVideoFrameCallback" in video) frame = video.requestVideoFrameCallback(reveal);
      else reveal();
    };
    const onError = () => {
      failed = true;
      if (!disposed) setReady(false);
    };
    const sync = () => {
      const play = visible && !document.hidden && !reduced.matches && !failed;
      setActive(play);
      if (!play) {
        video.pause();
        return;
      }
      // Poster is eagerly available. Attach the full-quality source only when
      // the artwork is on screen; never load the old decorative background video.
      if (!video.getAttribute("src")) video.src = "/media/avatar-loop-1080.mp4";
      void video.play().catch(() => {
        /* Autoplay may be denied; the sharp poster remains. */
      });
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.05 },
    );
    observer.observe(stage);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("error", onError);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      disposed = true;
      observer.disconnect();
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      if (frame) video.cancelVideoFrameCallback?.(frame);
      video.pause();
    };
  }, [stageRef, videoRef]);
  return { ready, active };
}
