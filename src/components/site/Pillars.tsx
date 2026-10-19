import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { pillars } from "@/data/festData";
import { programmeDestination } from "@/lib/event-discovery";
import { programmeWorlds } from "@/lib/programme-imagery";

const pillarImage: typeof programmeWorlds = {
  ...programmeWorlds,
  Informals: programmeWorlds.Informal,
};

export function Pillars({ cinematic = false }: { cinematic?: boolean }) {
  return (
    <section
      id="pillars"
      className="home-section home-section-pillars home-chapter relative overflow-hidden border-t border-border py-24 sm:py-28 lg:py-36"
    >
      <span aria-hidden="true" className="home-section-orbit home-section-orbit-left" />
      <span aria-hidden="true" className="home-section-glow home-section-glow-red" />
      <span aria-hidden="true" className="home-chapter-watermark">
        Worlds
      </span>

      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">What awaits you</p>
            <h2 className="home-section-title">{pillars.heading}</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              {String(pillars.items.length).padStart(2, "0")}
            </span>
            <p>
              Cultural, academic, sports, Pronites, workshops and informals. Find your place in the
              programme.
            </p>
          </div>
        </header>

        <div className="home-world-editorial mt-14 sm:mt-16">
          {pillars.items.map((p, i) => (
            <Link
              key={p.title}
              {...programmeDestination(p.title)}
              aria-label={`Explore ${p.title} events`}
              data-world={p.title.toLowerCase()}
              className="home-reveal-item home-world-card group relative overflow-hidden rounded-2xl border border-border bg-card outline-none focus-visible:border-accent"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="home-world-media absolute inset-0 overflow-hidden">
                <img
                  src={pillarImage[p.title].src}
                  srcSet={pillarImage[p.title].srcSet}
                  alt={pillarImage[p.title].alt}
                  loading="lazy"
                  decoding="async"
                  sizes={cinematic
                    ? `(max-width: 539px) 100vw, (max-width: 1023px) ${i === 0 || i === 3 ? 100 : 50}vw, (max-width: 1280px) ${i === 1 || i === 2 ? 25 : 50}vw, ${i === 1 || i === 2 ? 320 : 640}px`
                    : "(max-width: 359px) 100vw, (max-width: 639px) 50vw, (max-width: 1023px) 50vw, 33vw"}
                  width={1024}
                  height={640}
                  className="h-full w-full object-cover transition duration-[900ms] group-hover:scale-[1.055]"
                />
                <div className="home-world-vignette absolute inset-0" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_12%,color-mix(in_oklab,var(--accent)_24%,transparent),transparent_34%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              </div>

              <div className="relative flex h-full min-h-80 flex-col justify-between p-6 sm:p-7">
                <div className="flex items-start justify-between gap-5">
                  <span className="home-card-index">{String(i + 1).padStart(2, "0")}</span>
                  {pillarImage[p.title].archive && (
                    <span className="home-world-archive-label">2025 archive</span>
                  )}
                  <span className="home-card-arrow" aria-hidden="true">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                <div className="home-world-copy max-w-md">
                  <p className="home-world-eyebrow font-semibold uppercase text-accent/80">
                    Programme world
                  </p>
                  <h3 className="mt-2 font-display text-4xl leading-none tracking-[0.035em] text-foreground sm:text-5xl">
                    {p.title}
                  </h3>
                  <p className="mt-4 max-w-sm text-sm leading-6 text-foreground/70">{p.blurb}</p>
                </div>
              </div>
              <span aria-hidden="true" className="home-world-card-rail">
                <span>{p.title}</span>
                <span>CRB · 26</span>
              </span>
            </Link>
          ))}
        </div>

        <div className="home-section-outro mt-10 flex flex-col justify-between gap-5 border-t border-border/70 pt-7 sm:flex-row sm:items-center">
          <p className="max-w-xl text-xs leading-6 text-muted-foreground">
            Six distinct paths, one campus-wide festival experience. Follow a discipline or move
            freely between worlds.
          </p>
          <Link to="/events" className="home-outline-cta inline-flex items-center gap-3">
            Explore all events <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
