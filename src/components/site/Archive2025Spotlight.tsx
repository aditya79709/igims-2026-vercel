import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Crown, Handshake, Sparkles } from "lucide-react";

import { archive2025, archive2025Artists, archive2025Shots } from "@/data/archive2025";

const archiveMetrics = [
  { value: archive2025.festivalDays, label: "festival days" },
  { value: archive2025.eventListings, label: "event listings" },
  { value: archive2025.documentedActs, label: "documented acts" },
  { value: archive2025.archiveFrames, label: "archive frames" },
] as const;

const featuredArtist = archive2025Artists[0];
const supportingArtists = archive2025Artists.slice(1);
const supportingRows = [supportingArtists.slice(0, 2), supportingArtists.slice(2, 4)] as const;
const experienceFrameNumbers = [
  2, 3, 4, 14, 15, 23, 5, 7, 8, 9, 10, 12, 17, 18, 19, 20, 21, 22, 24, 25, 26, 29, 30, 39,
] as const;
const experienceFrames = experienceFrameNumbers.map((frameNumber) => ({
  ...archive2025Shots[frameNumber - 1],
  frameNumber,
}));

export function Archive2025Spotlight() {
  return (
    <section id="cerebrexia-2025" aria-labelledby="archive-2025-heading" className="scroll-mt-28">
      <header className="max-w-4xl">
        <p className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-accent">
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          CEREBREXIA 2025 · documented lineup
        </p>
        <h2
          id="archive-2025-heading"
          className="mt-5 font-display text-4xl leading-[0.96] tracking-wide text-foreground sm:text-6xl"
        >
          The artists who lit up our stages.
        </h2>
        <p className="mt-6 max-w-2xl text-sm leading-7 text-muted-foreground">
          Before the next lineup is revealed, look back at five documented acts across playback
          music, comedy, a live band and a DJ set from {archive2025.dates}.
        </p>
      </header>

      <article className="relative mt-10 overflow-hidden rounded-[1.75rem] border border-accent/45 bg-card shadow-[0_35px_100px_-62px_color-mix(in_oklab,var(--accent)_90%,transparent)]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 top-12 h-80 w-80 rounded-full bg-primary/18 blur-3xl"
        />
        <div className="relative grid lg:grid-cols-[minmax(18rem,0.82fr)_minmax(0,1.18fr)]">
          <figure className="relative min-h-[28rem] overflow-hidden bg-background sm:min-h-[38rem] lg:min-h-[44rem]">
            <img
              src={featuredArtist.image}
              alt={featuredArtist.imageAlt}
              loading="lazy"
              decoding="async"
              width={1300}
              height={1816}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-background/25" />
            <figcaption className="absolute inset-x-0 bottom-0 p-6 lg:hidden">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-accent">
                {featuredArtist.billing}
              </p>
              <p className="mt-2 font-display text-4xl text-white">{featuredArtist.name}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.08em] text-white/75">
                {featuredArtist.imageLabel}
              </p>
            </figcaption>
          </figure>

          <div className="relative flex flex-col justify-center p-7 sm:p-10 lg:p-14 xl:p-16">
            <div className="hidden lg:block">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/8 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
                <Crown aria-hidden="true" className="h-4 w-4" />
                {featuredArtist.billing}
              </span>
              <p className="mt-8 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                2025 marquee artist
              </p>
              <h3 className="mt-4 font-display text-6xl leading-[0.9] text-foreground xl:text-7xl">
                {featuredArtist.name}
              </h3>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary lg:mt-7">
              {featuredArtist.role}
            </p>
            <p className="mt-4 max-w-2xl text-base leading-8 text-foreground/90">
              {featuredArtist.description}
            </p>

            <div className="mt-8 grid gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-2">
              <div className="bg-background/75 p-5">
                <p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">Edition</p>
                <p className="mt-2 font-display text-xl text-foreground">CEREBREXIA 2025</p>
              </div>
              <div className="bg-background/75 p-5">
                <p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  Festival archive
                </p>
                <p className="mt-2 font-display text-xl text-foreground">{archive2025.dates}</p>
              </div>
            </div>
          </div>
        </div>
      </article>

      <div className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              More from the 2025 stage
            </p>
            <h3 className="mt-3 font-display text-3xl text-foreground sm:text-4xl">
              Four acts. One unforgettable run.
            </h3>
          </div>
          <p className="max-w-md text-xs leading-6 text-muted-foreground">
            Names, roles and portraits remain visible at every screen size — no hover is required to
            discover the lineup.
          </p>
        </div>

        <div className="relative mt-10 pl-9 md:pl-0">
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-3.5 top-0 w-px bg-gradient-to-b from-transparent via-accent/55 to-transparent md:left-1/2"
          />
          <div className="space-y-6 md:space-y-10">
            {supportingRows.map((row, rowIndex) => (
              <div
                key={row.map((artist) => artist.name).join("-")}
                className="relative grid gap-5 md:grid-cols-2 md:gap-16"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[1.77rem] top-8 flex h-7 w-7 items-center justify-center rounded-full border border-accent/55 bg-background text-[0.48rem] font-bold text-accent shadow-[0_0_24px_-8px_color-mix(in_oklab,var(--accent)_90%,transparent)] md:left-1/2 md:-translate-x-1/2"
                >
                  <Sparkles className="h-3 w-3" />
                </span>
                {row.map((artist, artistIndex) => {
                  const actNumber = rowIndex * 2 + artistIndex + 2;
                  return (
                    <article
                      key={artist.name}
                      className="group overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-500 hover:border-primary/50"
                    >
                      <div className="grid sm:grid-cols-[9rem_minmax(0,1fr)]">
                        <figure className="relative aspect-[4/3] overflow-hidden bg-background sm:aspect-[4/5]">
                          <img
                            src={artist.image}
                            alt={artist.imageAlt}
                            loading="lazy"
                            decoding="async"
                            width={1024}
                            height={1280}
                            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
                          />
                          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/35 to-transparent" />
                          <figcaption className="absolute inset-x-0 bottom-0 bg-background/70 px-3 py-2 text-xs uppercase tracking-[0.04em] text-white/80 backdrop-blur-sm">
                            {artist.imageLabel}
                          </figcaption>
                        </figure>
                        <div className="flex flex-col justify-center p-5 sm:p-6">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">
                              {artist.billing}
                            </p>
                            <span className="text-xs uppercase tracking-[0.06em] text-muted-foreground">
                              Act {String(actNumber).padStart(2, "0")}
                            </span>
                          </div>
                          <h4 className="mt-3 font-display text-2xl leading-tight text-foreground">
                            {artist.name}
                          </h4>
                          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                            {artist.role}
                          </p>
                          <p className="mt-4 text-xs leading-6 text-muted-foreground">
                            {artist.description}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <section aria-labelledby="archive-experience-heading" className="mt-20">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
              Original CEREBREXIA 2025 archive
            </p>
            <h3
              id="archive-experience-heading"
              className="mt-3 font-display text-4xl leading-none text-foreground sm:text-5xl"
            >
              Stage, crowd and campus — as it happened.
            </h3>
          </div>
          <p className="max-w-2xl text-sm leading-7 text-muted-foreground lg:justify-self-end">
            Twenty-four genuine frames from IGIMS Patna: headline performances, a packed main arena,
            creative showcases and the student community that powered every day.
          </p>
        </div>

        <div className="mt-9 columns-2 gap-3 md:columns-3 lg:columns-4">
          {experienceFrames.map((frame, index) => (
            <figure
              key={frame.frameNumber}
              className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border border-border bg-card"
            >
              <img
                src={frame.url}
                alt={frame.alt}
                loading="lazy"
                decoding="async"
                width={1080}
                height={index % 3 === 0 ? 1350 : 1080}
                className={`w-full object-cover transition duration-700 group-hover:scale-[1.025] ${
                  index % 3 === 0
                    ? "aspect-[4/5]"
                    : index % 3 === 1
                      ? "aspect-square"
                      : "aspect-[3/4]"
                }`}
              />
              <figcaption className="absolute inset-x-0 bottom-0 translate-y-full bg-background/80 px-3 py-2 text-xs uppercase tracking-[0.04em] text-white/85 backdrop-blur-sm transition-transform duration-300 group-hover:translate-y-0 group-focus-within:translate-y-0">
                Original archive · frame {String(frame.frameNumber).padStart(2, "0")}
              </figcaption>
            </figure>
          ))}
        </div>

        <article className="relative mt-8 overflow-hidden rounded-[1.75rem] border border-accent/40 bg-card">
          <img
            src={archive2025Shots[13].url}
            alt="CEREBREXIA 2025 crowd, illuminated stage and visible event partner placement"
            loading="lazy"
            decoding="async"
            width={1080}
            height={1350}
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <span className="absolute inset-0 bg-gradient-to-r from-background via-background/95 to-background/55" />
          <div className="relative grid gap-8 p-7 sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-12">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-accent">
                <Handshake className="h-4 w-4" aria-hidden="true" /> Partner with CEREBREXIA
              </p>
              <h3 className="mt-4 font-display text-4xl leading-none text-foreground sm:text-5xl">
                Put your brand inside the experience.
              </h3>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-foreground/80">
                Build a tailored collaboration across the main stage, delegate experience and campus
                activations. We discuss every partnership directly with your team.
              </p>
            </div>
            <Link
              to="/partner-with-us"
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-accent px-6 text-xs font-semibold uppercase tracking-[0.08em] text-accent-foreground transition-transform hover:-translate-y-0.5"
            >
              Start a partnership <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </section>

      <footer className="mt-14 grid overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-[minmax(0,1fr)_auto] lg:items-stretch">
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          {archiveMetrics.map((metric) => (
            <div key={metric.label} className="bg-card p-5 sm:p-6">
              <p className="font-display text-3xl text-primary">{metric.value}</p>
              <p className="mt-1 text-xs uppercase leading-relaxed tracking-[0.08em] text-muted-foreground">
                {metric.label}
              </p>
            </div>
          ))}
        </div>
        <Link
          to="/"
          hash="rewind"
          className="inline-flex min-h-20 items-center justify-center gap-3 border-t border-border px-7 text-center text-xs font-semibold uppercase tracking-[0.08em] text-accent transition-colors hover:bg-accent hover:text-accent-foreground lg:border-l lg:border-t-0"
        >
          Explore the complete 2025 rewind
          <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </footer>
    </section>
  );
}
