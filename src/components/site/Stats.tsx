import { useEffect, useRef, useState } from "react";

import { archive2025 } from "@/data/archive2025";
import { stats } from "@/data/festData";

const verifiedMetrics = [
  {
    label: "Festival Days",
    value: archive2025.festivalDays,
    context: archive2025.dates,
  },
  {
    label: "Archived Event Listings",
    value: archive2025.eventListings,
    context: "Across six programme categories",
  },
  {
    label: "Documented Stage Acts",
    value: archive2025.documentedActs,
    context: "Music, comedy, band and DJ",
  },
  {
    label: "Original Archive Frames",
    value: archive2025.archiveFrames,
    context: "Preserved in the 2025 rewind",
  },
] as const;

export function Stats() {
  return (
    <section
      id="community"
      className="home-section home-stats-section home-chapter relative overflow-hidden border-t border-border py-24 sm:py-28 lg:py-36"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 top-0 h-96 w-96 rounded-full bg-primary/15 blur-3xl"
      />
      <span aria-hidden="true" className="home-chapter-watermark">
        Evidence
      </span>
      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">2025 · verified archive</p>
            <h2 className="home-section-title">{stats.heading}</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              04
            </span>
            <p>{stats.note}</p>
          </div>
        </header>

        <div className="home-data-integrity mt-10 flex flex-col justify-between gap-4 border-y border-border/70 py-5 sm:flex-row sm:items-center">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.28em] text-accent">
            Published archive · verified values only
          </p>
          <p className="max-w-xl text-xs leading-6 text-muted-foreground">
            Attendance and participating-college totals remain unpublished until confirmed by the
            organising committee.
          </p>
        </div>

        <dl className="home-stats-grid mt-10 grid sm:grid-cols-2 lg:grid-cols-4">
          {verifiedMetrics.map((stat, index) => (
            <div
              key={stat.label}
              className="home-reveal-item home-stat-card group relative min-h-64 overflow-hidden border border-border bg-card/70 p-6 sm:p-7"
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <span
                aria-hidden="true"
                className="absolute right-4 top-3 font-display text-6xl text-foreground/[0.035] transition-colors duration-500 group-hover:text-primary/[0.08]"
              >
                0{index + 1}
              </span>
              <dt className="home-stat-label relative font-semibold uppercase text-muted-foreground">
                {stat.label}
              </dt>
              <dd className="relative mt-8 font-display text-6xl leading-none text-primary lg:text-7xl">
                <Counter target={stat.value} />
              </dd>
              <dd className="relative mt-6 max-w-48 text-xs leading-6 text-muted-foreground">
                {stat.context}
              </dd>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-primary transition-transform duration-500 group-hover:scale-x-100"
              />
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Counter({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const animationFrame = useRef<number | null>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const finish = () => setValue(target);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    const run = () => {
      const startedAt = performance.now();
      const duration = Math.min(1_500, 850 + target * 7);
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(target * eased));
        if (progress < 1) animationFrame.current = window.requestAnimationFrame(tick);
      };
      animationFrame.current = window.requestAnimationFrame(tick);
    };

    if (!("IntersectionObserver" in window)) {
      run();
      return () => {
        if (animationFrame.current !== null) window.cancelAnimationFrame(animationFrame.current);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        run();
      },
      { threshold: 0.35 },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      if (animationFrame.current !== null) window.cancelAnimationFrame(animationFrame.current);
    };
  }, [target]);

  return (
    <span ref={ref}>
      <span className="sr-only">{target.toLocaleString("en-IN")}</span>
      <span aria-hidden="true">{value.toLocaleString("en-IN")}</span>
    </span>
  );
}
