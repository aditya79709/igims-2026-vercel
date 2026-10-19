import { useEffect, useState } from "react";

/** Ambient motion runs by default; the device's accessibility setting always wins. */
export function useReducedDecorativeMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
    };
  }, []);
  return reduced;
}
