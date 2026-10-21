import { useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from "react";
import storm from "@/assets/festival-imagery/royal-veil-1672.webp";
import stormSmall from "@/assets/festival-imagery/royal-veil-960.webp";
import { GUARDIAN_CYCLE_MS, guardianFlightFrames, type GuardianGeometry } from "./guardian-flight";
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
  const sceneRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  const syncRef = useRef<() => void>(() => {});
  const flightsRef = useRef<Animation[]>([]);
  const flightTimesRef = useRef<(number | null)[]>([]);
  const runningRef = useRef(false);
  const wingId = useId().replace(/:/g, "");
  pausedRef.current = paused;
  const [running, setRunning] = useState(false);
  const [geometry, setGeometry] = useState<GuardianGeometry | null>(null);
  runningRef.current = running;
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
      const next = {
        width: h.width,
        floor: s.bottom - h.top,
        x: s.left + s.width / 2 - h.left,
        y: s.top + s.height * 0.23 - h.top,
        size: s.width,
      };
      hero.style.setProperty("--guardian-floor", `${next.floor}px`);
      setGeometry((previous) =>
        previous &&
        Object.keys(next).every(
          (key) =>
            Math.abs(
              next[key as keyof GuardianGeometry] - previous[key as keyof GuardianGeometry],
            ) < 1,
        )
          ? previous
          : next,
      );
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
    // React inserts/removes dialogs; CSS animation frames do not trigger this observer.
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

  useEffect(() => {
    if (!geometry || !sceneRef.current) return;
    const flights = Array.from(sceneRef.current.querySelectorAll<HTMLElement>(".guardian-bat")).map(
      (node, index) => {
        const duration = GUARDIAN_CYCLE_MS + (index % 4) * 1700;
        const flight = node.animate(guardianFlightFrames(geometry, index), {
          duration,
          iterations: Infinity,
          easing: "linear",
        });
        flight.currentTime = flightTimesRef.current[index] ?? (index * 4379) % duration;
        if (!runningRef.current) flight.pause();
        return flight;
      },
    );
    flightsRef.current = flights;
    return () => {
      flightTimesRef.current = flights.map((flight) =>
        typeof flight.currentTime === "number" ? flight.currentTime : null,
      );
      flights.forEach((flight) => flight.cancel());
      flightsRef.current = [];
    };
  }, [geometry]);

  useEffect(() => {
    flightsRef.current.forEach((flight) => (running ? flight.play() : flight.pause()));
  }, [running]);

  const count = geometry && geometry.width < 768 ? 6 : 10;
  return (
    <div
      ref={sceneRef}
      className="guardian-scene"
      data-running={running}
      data-scene-craft="true"
      aria-hidden="true"
    >
      <svg width="0" height="0" className="guardian-bat-definitions" focusable="false">
        <defs>
          <linearGradient id={`${wingId}-membrane`} x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0" stopColor="#4a3c3f" />
            <stop offset="0.36" stopColor="#201e23" />
            <stop offset="1" stopColor="#090a0e" />
          </linearGradient>
          <g id={`${wingId}-wing`}>
            <path
              d="M119 69C101 56 90 40 67 29C44 18 25 16 7 8C13 30 16 51 24 71C36 50 48 54 57 90C69 67 81 72 89 105C99 89 108 93 119 116Z"
              fill={`url(#${wingId}-membrane)`}
              stroke="#655354"
              strokeWidth="0.7"
            />
            <path
              d="M118 71Q73 33 7 8M118 72Q68 41 24 71M118 75Q76 54 57 90M118 78Q93 67 89 105"
              fill="none"
              stroke="#8c7775"
              strokeOpacity="0.3"
              strokeWidth="0.8"
            />
          </g>
        </defs>
      </svg>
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
      {["rear", "front"].map((layer) => (
        <div key={layer} className={`guardian-flock guardian-flock-${layer}`}>
          {Array.from({ length: count }, (_, index) => index)
            .filter((index) => (index % 3 ? "rear" : "front") === layer)
            .map((index) => (
              <span
                key={index}
                className="guardian-bat"
                style={
                  {
                    width: `${(geometry && geometry.width < 768 ? 35 : 46) + (index % 3) * 8}px`,
                    "--wing-period": `${2150 + ((index * 157) % 950)}ms`,
                    "--wing-delay": `${index * -367}ms`,
                  } as CSSProperties
                }
              >
                <span className="guardian-bat-figure">
                  <svg viewBox="0 0 240 140" className="guardian-bat-anatomy" focusable="false">
                    <g className="guardian-craft-wing guardian-craft-wing-left">
                      <use href={`#${wingId}-wing`} />
                    </g>
                    <g className="guardian-craft-wing guardian-craft-wing-right">
                      <use href={`#${wingId}-wing`} transform="translate(240 0) scale(-1 1)" />
                    </g>
                    <path
                      d="M114 60L111 42L118 50L122 50L129 42L126 60C132 71 129 89 124 104L120 119L116 103C111 88 108 71 114 60Z"
                      fill="#17151b"
                      stroke="#5a4c50"
                      strokeWidth="0.7"
                    />
                    <path
                      d="M118 62Q115 80 120 101"
                      fill="none"
                      stroke="#a28c86"
                      strokeOpacity="0.25"
                      strokeWidth="1"
                    />
                  </svg>
                </span>
              </span>
            ))}
        </div>
      ))}
    </div>
  );
}
