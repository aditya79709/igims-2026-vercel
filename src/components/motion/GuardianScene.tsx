import { useEffect, useRef, useState, type RefObject } from "react";
import storm from "@/assets/festival-imagery/royal-veil-1672.webp";
import stormSmall from "@/assets/festival-imagery/royal-veil-960.webp";
import "./guardian-scene.css";
import "./guardian-craft.css";
import { useGuardianDepth } from "./use-guardian-depth";

export function GuardianScene({
  heroRef,
  stageRef,
  paused = false,
}: {
  heroRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  paused?: boolean;
}) {
  const pausedRef = useRef(paused);
  const syncRef = useRef<() => void>(() => {});
  const [running, setRunning] = useState(false);
  pausedRef.current = paused;
  useGuardianDepth(heroRef, running);

  useEffect(() => {
    const hero = heroRef.current;
    const stage = stageRef.current;
    if (!hero || !stage) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let allowed = false;
    let scheduled = 0;
    const poster = stage.querySelector("img");
    const sync = () => {
      const active =
        allowed &&
        !pausedRef.current &&
        visible &&
        !document.hidden &&
        !reduced.matches &&
        Boolean(poster?.complete && poster.naturalWidth) &&
        !document.querySelector(
          '.site-preloader, .site-mobile-menu.is-open, [role="dialog"][data-state="open"], dialog[open]',
        );
      hero.dataset.guardianMotion = active ? "active" : "paused";
      setRunning(active);
    };
    syncRef.current = sync;
    const queueSync = () => {
      if (!scheduled)
        scheduled = requestAnimationFrame(() => {
          scheduled = 0;
          sync();
        });
    };
    const measure = () => {
      const h = hero.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      hero.style.setProperty("--guardian-floor", `${s.bottom - h.top}px`);
      queueSync();
    };
    const intersection = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
        sync();
      },
      { threshold: [0, 0.2] },
    );
    const resize = new ResizeObserver(measure);
    const mutations = new MutationObserver(queueSync);
    intersection.observe(stage);
    resize.observe(hero);
    resize.observe(stage);
    mutations.observe(document.body, { childList: true, subtree: true });
    const menu = document.querySelector(".site-mobile-menu");
    if (menu) mutations.observe(menu, { attributes: true, attributeFilter: ["class"] });
    const delay = setTimeout(() => {
      allowed = true;
      sync();
    }, 1000);
    poster?.addEventListener("load", sync);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    measure();
    return () => {
      clearTimeout(delay);
      cancelAnimationFrame(scheduled);
      intersection.disconnect();
      resize.disconnect();
      mutations.disconnect();
      poster?.removeEventListener("load", sync);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      delete hero.dataset.guardianMotion;
      hero.style.removeProperty("--guardian-floor");
      syncRef.current = () => {};
    };
  }, [heroRef, stageRef]);

  useEffect(() => {
    syncRef.current();
  }, [paused]);

  return (
    <div
      className="guardian-scene"
      data-running={running}
      data-scene-craft="true"
      aria-hidden="true"
    >
      <div className="guardian-environment">
        <img
          className="guardian-environment-image"
          src={storm}
          srcSet={`${stormSmall} 960w, ${storm} 1672w`}
          sizes="100vw"
          width={1672}
          height={941}
          alt=""
          decoding="async"
          fetchPriority="low"
          draggable={false}
        />
        <div className="guardian-ambient-clouds" />
        <div className="guardian-environment-shade" />
      </div>
      <div className="guardian-blue-light" />
      <div className="guardian-red-light" />
      <div className="guardian-mist guardian-mist-left" />
      <div className="guardian-mist guardian-mist-right" />
      <div className="guardian-craft-mist" />
    </div>
  );
}
