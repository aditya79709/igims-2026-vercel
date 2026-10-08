import { EyeOff, Sparkles } from "lucide-react";

import day1 from "@/assets/pronite/pronite-day-1.jpg";
import day2 from "@/assets/pronite/pronite-day-2.jpg";
import day3 from "@/assets/pronite/pronite-day-3.jpg";

const nights = [
  {
    id: "opening-night",
    day: "Day 1",
    date: "18 December 2026",
    night: "Opening Night",
    image: day1,
    artist: "Akhil Sachdeva",
    supportingAct: "DJ Night",
    finale: false,
  },
  {
    id: "star-night",
    day: "Day 2",
    date: "19 December 2026",
    night: "Star Night",
    image: day2,
    artist: "Asees Kaur",
    supportingAct: "DJ Night",
    finale: false,
  },
  {
    id: "pro-night",
    day: "Day 3",
    date: "20 December 2026",
    night: "Pro Night",
    image: day3,
    artist: "Darshan Raval",
    supportingAct: "DJ Night",
    finale: true,
  },
] as const;

export function ProNightLineup() {
  return (
    <section aria-labelledby="pro-night-lineup" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-primary">
            Three evenings · one unfolding story
          </p>
          <h2
            id="pro-night-lineup"
            className="mt-3 max-w-3xl font-display text-4xl leading-[0.95] text-foreground sm:text-5xl"
          >
            The names taking shape for 2026.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-7 text-muted-foreground">
          The expected artist slate is presented without promotional portraits while final artwork
          and billing await the official reveal.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,0.82fr)_minmax(0,1.28fr)]">
        {nights.map((night) => (
          <article
            key={night.day}
            id={night.id}
            className={`group relative min-h-[30rem] scroll-mt-28 overflow-hidden rounded-[1.5rem] border bg-card sm:min-h-[34rem] ${
              night.finale
                ? "border-accent/65 shadow-[0_32px_90px_-48px_color-mix(in_oklab,var(--accent)_90%,transparent)]"
                : "border-border"
            }`}
          >
            <img
              src={night.image}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              width={1024}
              height={1280}
              className="absolute inset-[-5%] h-[110%] w-[110%] scale-110 object-cover object-top blur-[7px] brightness-[0.42] saturate-75 transition-transform duration-[1200ms] group-hover:scale-[1.14]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/45 to-background/20" />
            <div
              className={`absolute inset-3 rounded-[1.1rem] border ${
                night.finale ? "border-accent/35" : "border-white/10"
              }`}
            />

            <div className="relative flex min-h-[30rem] flex-col justify-between p-6 sm:min-h-[34rem] sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    {night.day}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-white/65">
                    {night.date}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] backdrop-blur-md ${
                    night.finale
                      ? "border-accent/45 bg-accent/10 text-accent"
                      : "border-white/15 bg-background/35 text-white/75"
                  }`}
                >
                  {night.finale ? (
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  Expected artist
                </span>
              </div>

              <div>
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                  Expected artist
                </p>
                <h3
                  className={`font-display leading-none text-foreground ${
                    night.finale ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl"
                  }`}
                >
                  {night.artist}
                </h3>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-background/55 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-white backdrop-blur-md">
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent" />
                    {night.night}
                  </span>
                  <span className="inline-flex max-w-full items-center rounded-full border border-accent/35 bg-accent/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent backdrop-blur-md">
                    + {night.supportingAct}
                  </span>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="grid gap-5 border-y border-border py-7 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-8">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          Expected lineup · visual reveal pending
        </span>
        <p className="max-w-3xl font-display text-2xl leading-tight text-foreground sm:text-3xl">
          While the final 2026 campaign artwork is prepared, revisit the artists who made CEREBREXIA
          2025 nights to remember.
        </p>
      </div>
    </section>
  );
}
