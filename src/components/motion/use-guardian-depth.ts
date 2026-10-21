import { useEffect, useRef, type RefObject } from "react";

/** Small, natural-flow depth. The existing flock owns visibility and pausing. */
export function useGuardianDepth(heroRef: RefObject<HTMLElement | null>, active: boolean) {
  const activeRef = useRef(active);
  const syncRef = useRef(() => {});
  activeRef.current = active;

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    let frame = 0;
    let last = "";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const properties = [
      "--scene-cloud-y",
      "--scene-portrait-y",
      "--scene-rear-y",
      "--scene-near-y",
      "--scene-mist-y",
    ];
    hero.dataset.sceneDepth = "layered";
    const update = () => {
      frame = 0;
      if (!activeRef.current || document.hidden || reduced.matches) return;
      const bounds = hero.getBoundingClientRect();
      const progress = Math.min(
        1,
        Math.max(0, -bounds.top) / Math.max(1, Math.min(bounds.height, innerHeight)),
      );
      const phone = innerWidth < 768;
      const values = [
        phone ? 20 : 42,
        phone ? 8 : 16,
        phone ? -24 : -44,
        phone ? -44 : -90,
        phone ? -64 : -125,
      ].map((distance) => `${(progress * distance).toFixed(2)}px`);
      const state = values.join("|");
      if (state === last) return;
      last = state;
      properties.forEach((property, index) => hero.style.setProperty(property, values[index]));
      // Actual applied layer positions, for intermediate-scroll visual evidence.
      hero.dataset.scVerifyState = state;
    };
    const queue = () => {
      if (activeRef.current && !frame) frame = requestAnimationFrame(update);
    };
    syncRef.current = queue;
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue, { passive: true });
    queue();
    return () => {
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
      syncRef.current = () => {};
      properties.forEach((property) => hero.style.removeProperty(property));
      delete hero.dataset.sceneDepth;
      delete hero.dataset.scVerifyState;
    };
  }, [heroRef]);

  useEffect(() => {
    syncRef.current();
  }, [active]);
}
