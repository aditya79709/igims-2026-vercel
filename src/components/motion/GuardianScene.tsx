import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import storm from "@/assets/festival-imagery/royal-veil-1672.webp";
import stormSmall from "@/assets/festival-imagery/royal-veil-960.webp";
import bat from "@/assets/registration-bat-silhouette.png";
import { GUARDIAN_CYCLE_MS, guardianFlightFrames, type GuardianGeometry } from "./guardian-flight";
import "./guardian-scene.css";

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
  pausedRef.current = paused;
  const [running, setRunning] = useState(false);
  const [geometry, setGeometry] = useState<GuardianGeometry | null>(null);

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

  useEffect(() => { syncRef.current(); }, [paused]);

  useEffect(() => {
    if (!running || !geometry || !sceneRef.current) return;
    const flights = Array.from(sceneRef.current.querySelectorAll<HTMLElement>(".guardian-bat")).map(
      (node, index) =>
        node.animate(guardianFlightFrames(geometry, index), {
          duration: GUARDIAN_CYCLE_MS,
          delay: 850 + ((index * 383) % 2200),
          iterations: Infinity,
          easing: "linear",
        }),
    );
    return () => flights.forEach((flight) => flight.cancel());
  }, [running, geometry]);

  const count = geometry && geometry.width < 768 ? 5 : 8;
  return (
    <div ref={sceneRef} className="guardian-scene" data-running={running} aria-hidden="true">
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
      {["rear", "front"].map((layer) => (
        <div key={layer} className={`guardian-flock guardian-flock-${layer}`}>
          {Array.from({ length: count }, (_, index) => index)
            .filter((index) => (index < 4 ? "rear" : "front") === layer)
            .map((index) => (
              <span
                key={index}
                className="guardian-bat"
                style={
                  {
                    width: `${(geometry && geometry.width < 768 ? 27 : 38) + (index % 3) * 9}px`,
                    "--wing-period": `${680 + ((index * 71) % 320)}ms`,
                    "--wing-delay": `${index * -163}ms`,
                  } as CSSProperties
                }
              >
                <span className="guardian-bat-figure">
                  {["left", "body", "right"].map((part) => (
                    <img
                      key={part}
                      className={`guardian-bat-${part}`}
                      src={bat}
                      width={640}
                      height={360}
                      alt=""
                      draggable={false}
                    />
                  ))}
                </span>
              </span>
            ))}
        </div>
      ))}
    </div>
  );
}
