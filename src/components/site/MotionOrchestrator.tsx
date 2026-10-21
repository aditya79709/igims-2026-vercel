import { useEffect, useRef } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useReducedDecorativeMotion } from "@/hooks/use-decorative-motion";

const REVEAL_SELECTOR = [
  "main > section",
  "main > div > section",
  "main .reveal-on-scroll",
  "main .home-reveal-item",
  "main [data-motion-reveal]",
].join(",");

const ROUTE_REVEAL_DELAY_MS = 150;
const ROUTE_REVEAL_DURATION_MS = 290;

/**
 * Coordinates route and scroll motion without owning page or business state.
 * The observer only adds presentation attributes to elements that already exist.
 */
export function MotionOrchestrator() {
  const reduceMotion = useReducedDecorativeMotion();
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const transitionTimerRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.dataset.motionPreference = reduceMotion ? "reduced" : "full";
    if (reduceMotion) delete document.documentElement.dataset.routeMotion;
  }, [reduceMotion]);

  useEffect(() => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hasNativeViewTransitions = "startViewTransition" in document;

    root.classList.toggle("has-native-view-transitions", hasNativeViewTransitions);

    const clearTransitionTimers = () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
      }
    };

    const unsubscribeBeforeNavigate = router.subscribe("onBeforeNavigate", (event) => {
      if (!event.pathChanged || reduceMotion || reducedMotion.matches || hasNativeViewTransitions)
        return;
      clearTransitionTimers();
      root.dataset.routeMotion = "covering";
    });

    const unsubscribeRendered = router.subscribe("onRendered", (event) => {
      if (!event.pathChanged || reduceMotion || reducedMotion.matches || hasNativeViewTransitions)
        return;

      transitionTimerRef.current = window.setTimeout(() => {
        root.dataset.routeMotion = "revealing";
        cleanupTimerRef.current = window.setTimeout(() => {
          delete root.dataset.routeMotion;
          cleanupTimerRef.current = null;
        }, ROUTE_REVEAL_DURATION_MS);
        transitionTimerRef.current = null;
      }, ROUTE_REVEAL_DELAY_MS);
    });

    return () => {
      unsubscribeBeforeNavigate();
      unsubscribeRendered();
      clearTransitionTimers();
      root.classList.remove("has-native-view-transitions");
      delete root.dataset.routeMotion;
    };
  }, [router, reduceMotion]);

  useEffect(() => {
    const root = document.documentElement;
    const reducedMotion =
      reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let observer: IntersectionObserver | null = null;
    let activationTimer = 0;
    let firstFrame = 0;
    let secondFrame = 0;

    const activate = () => {
      activationTimer = window.setTimeout(() => {
        firstFrame = window.requestAnimationFrame(() => {
          secondFrame = window.requestAnimationFrame(() => {
            const candidates = Array.from(
              new Set(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)),
            ).filter(
              (element) => element.id !== "hero" && !element.closest("[aria-hidden='true']"),
            );

            // Read all geometry before writes; the hero owns its own entrance.
            const bounds = candidates.map((element) => element.getBoundingClientRect());

            root.classList.add("cerebrexia-motion-ready");

            candidates.forEach((element, index) => {
              element.classList.add("cerebrexia-motion-target");
              element.style.setProperty("--motion-order", String(index % 5));
            });

            if (reducedMotion || !("IntersectionObserver" in window)) {
              candidates.forEach((element) => {
                element.dataset.motionState = "visible";
              });
              return;
            }

            observer = new IntersectionObserver(
              (entries) => {
                for (const entry of entries) {
                  if (!entry.isIntersecting) continue;
                  const element = entry.target as HTMLElement;
                  element.dataset.motionState = "visible";
                  observer?.unobserve(element);
                }
              },
              { rootMargin: "0px 0px -8% 0px", threshold: 0 },
            );

            for (const [index, element] of candidates.entries()) {
              const rect = bounds[index];
              // A section taller than the viewport can never reach a percentage-based
              // intersection threshold reliably. Keep those catalogue-style sections
              // visible and let their own cards/images load progressively.
              const isOversizedSection = rect.height > window.innerHeight * 1.5;
              if (isOversizedSection || (rect.top < window.innerHeight * 0.92 && rect.bottom > 0)) {
                element.dataset.motionState = "visible";
              } else {
                element.dataset.motionState = "pending";
                observer.observe(element);
              }
            }
          });
        });
      }, 0);
    };
    const opening = document.querySelector(
      '#hero[data-opening-phase="pending"], #hero[data-opening-phase="playing"], #hero[data-opening-phase="revealing"]',
    );
    if (opening && root.dataset.openingBoot !== "ready")
      document.addEventListener("cerebrexia:opening-ready", activate, { once: true });
    else activate();

    return () => {
      window.clearTimeout(activationTimer);
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      observer?.disconnect();
      document.removeEventListener("cerebrexia:opening-ready", activate);
      document.querySelectorAll<HTMLElement>(`${REVEAL_SELECTOR}`).forEach((element) => {
        if (element.dataset.motionState === "pending") element.dataset.motionState = "visible";
      });
    };
  }, [pathname, reduceMotion]);

  return (
    <div className="site-route-transition" aria-hidden="true">
      <span />
      <span />
    </div>
  );
}
