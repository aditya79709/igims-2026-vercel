import { useEffect, useState, type RefObject } from "react";
import { CinematicBats, type Flight } from "./CinematicBats";

export function HeroBatFlight({
  heroRef,
  stageRef,
}: {
  heroRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
}) {
  const [flight, setFlight] = useState<Flight | null>(null);
  useEffect(() => {
    const hero = heroRef.current;
    const stage = stageRef.current;
    if (!hero || !stage) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let allowed = false;
    let playing = false;
    const stop = () => {
      if (playing) {
        playing = false;
        setFlight(null);
      }
    };
    const sync = () => {
      if (
        !allowed ||
        !visible ||
        document.hidden ||
        reduced.matches ||
        document.querySelector(
          '.site-preloader, .site-mobile-menu.is-open, [role="dialog"][data-state="open"], dialog[open]',
        )
      ) {
        stop();
        return;
      }
      if (playing) return;
      const poster = stage.querySelector<HTMLImageElement>("img");
      if (!poster?.complete || !poster.naturalWidth) return;
      const bounds = hero.getBoundingClientRect();
      const avatar = stage.getBoundingClientRect();
      const origin = {
        x: avatar.left + avatar.width / 2 - bounds.left,
        y: avatar.top + avatar.height * 0.3 - bounds.top,
      };
      playing = true;
      setFlight({
        origin,
        destination: origin,
        width: bounds.width,
        height: Math.min(bounds.height, window.innerHeight - bounds.top),
        compact: innerWidth < 768,
      });
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
        sync();
      },
      { threshold: [0, 0.25] },
    );
    const mutations = new MutationObserver(sync);
    observer.observe(stage);
    mutations.observe(document.body, { childList: true, subtree: true });
    const menu = document.querySelector(".site-mobile-menu");
    if (menu) mutations.observe(menu, { attributes: true, attributeFilter: ["class"] });
    const poster = stage.querySelector("img");
    poster?.addEventListener("load", sync);
    const delay = window.setTimeout(() => {
      allowed = true;
      sync();
    }, 2800);
    const resize = () => {
      stop();
      sync();
    };
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      clearTimeout(delay);
      observer.disconnect();
      mutations.disconnect();
      poster?.removeEventListener("load", sync);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      window.removeEventListener("resize", resize);
    };
  }, [heroRef, stageRef]);
  return flight ? (
    <div className="hero-cinema-flight">
      <CinematicBats flight={flight} home />
    </div>
  ) : null;
}
