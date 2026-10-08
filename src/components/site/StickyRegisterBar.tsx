import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

import { fest } from "@/data/festData";

export function StickyRegisterBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      setVisible(window.scrollY > Math.max(320, window.innerHeight * 0.68));
    };

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("resize", updateVisibility);

    return () => {
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("resize", updateVisibility);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="home-sticky-register fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm tracking-[0.08em] text-foreground">
            {fest.name}
          </p>
          <p className="truncate text-[0.55rem] uppercase tracking-[0.22em] text-muted-foreground">
            {fest.dateDisplay}
          </p>
        </div>
        <Link
          to={fest.hero.primaryCta.to}
          className="shrink-0 bg-primary px-5 py-2.5 text-[0.6rem] font-semibold uppercase tracking-[0.25em] text-primary-foreground"
        >
          {fest.hero.primaryCta.label}
        </Link>
      </div>
    </div>
  );
}
