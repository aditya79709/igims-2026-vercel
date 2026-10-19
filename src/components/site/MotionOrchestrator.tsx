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
  const initialRevealPassRef = useRef(true);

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
      if (!event.pathChanged || reduceMotion || reducedMotion.matches || hasNativeViewTransitions) return;
      clearTransitionTimers();
      root.dataset.routeMotion = "covering";
    });

    const unsubscribeRendered = router.subscribe("onRendered", (event) => {
      if (!event.pathChanged || reduceMotion || reducedMotion.matches || hasNativeViewTransitions) return;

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
    const reducedMotion = reduceMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let observer: IntersectionObserver | null = null;
    let activationTimer = 0;
    let firstFrame = 0;
    let secondFrame = 0;

    // The homepage contains lazy route chunks. Waiting through its opening
    // sequence prevents DOM presentation attributes from racing hydration.
    const activationDelay = initialRevealPassRef.current ? 2_300 : 0;

    activationTimer = window.setTimeout(() => {
      initialRevealPassRef.current = false;
      firstFrame = window.requestAnimationFrame(() => {
        secondFrame = window.requestAnimationFrame(() => {
          const candidates = Array.from(
            new Set(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)),
          ).filter((element) => !element.closest("[aria-hidden='true']"));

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

          for (const element of candidates) {
            const bounds = element.getBoundingClientRect();
            // A section taller than the viewport can never reach a percentage-based
            // intersection threshold reliably. Keep those catalogue-style sections
            // visible and let their own cards/images load progressively.
            const isOversizedSection = bounds.height > window.innerHeight * 1.5;
            if (
              isOversizedSection ||
              (bounds.top < window.innerHeight * 0.92 && bounds.bottom > 0)
            ) {
              element.dataset.motionState = "visible";
            } else {
              element.dataset.motionState = "pending";
              observer.observe(element);
            }
          }
        });
      });
    }, activationDelay);

    return () => {
      window.clearTimeout(activationTimer);
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      observer?.disconnect();
      document.querySelectorAll<HTMLElement>(`${REVEAL_SELECTOR}`).forEach(element => {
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
