import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { events } from "@/data/festData";
import { eventCatalogue, eventCategories, eventParticipationFee } from "@/data/eventCatalogue";
import { eventArtwork, eventArtworkSmall } from "@/lib/event-artwork";

// One highlight per category so the preview mirrors the full line-up.
const featured = eventCategories
  .map((cat) => eventCatalogue.find((e) => e.category === cat))
  .filter((e): e is (typeof eventCatalogue)[number] => Boolean(e));

const spotlight = featured.find((event) => event.category === "Cultural") ?? featured[0];
const programmeRail = featured.filter((event) => event.id !== spotlight.id);

export function EventsPreview() {
  return (
    <section
      id="events-preview"
      className="home-section home-section-events home-chapter relative overflow-hidden border-t border-border py-24 sm:py-28 lg:py-36"
    >
      <span aria-hidden="true" className="home-section-orbit home-section-orbit-right" />
      <span aria-hidden="true" className="home-section-glow home-section-glow-blue" />
      <span aria-hidden="true" className="home-chapter-watermark home-chapter-watermark-right">
        Line-up
      </span>

      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">The line-up</p>
            <h2 className="home-section-title">{events.heading}</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              {String(featured.length).padStart(2, "0")}
            </span>
            <p>{events.description}</p>
          </div>
        </header>

        <div className="home-events-stage mt-10 sm:mt-12">
          <Link
            to="/events"
            search={{ event: spotlight.id }}
            data-event={spotlight.id}
            className="home-reveal-item home-event-spotlight group relative overflow-hidden rounded-2xl border border-border bg-card outline-none focus-visible:border-accent"
            aria-label={`Explore ${spotlight.name}`}
          >
            <div className="absolute inset-0 overflow-hidden">
              <img
                src={eventArtwork[spotlight.id]}
                srcSet={`${eventArtworkSmall[spotlight.id]} 480w, ${eventArtwork[spotlight.id]} 960w`}
                sizes="(max-width: 767px) 100vw, 50vw"
                alt={`Illustrative photo for ${spotlight.name}`}
                loading="lazy"
                decoding="async"
                width={1024}
                height={1280}
                className="h-full w-full object-cover transition duration-[1000ms] group-hover:scale-[1.045]"
              />
              <div className="home-event-spotlight-vignette absolute inset-0" />
            </div>

            <div className="relative flex h-full min-h-[34rem] flex-col justify-between p-6 sm:p-8 lg:min-h-[42rem] lg:p-10">
              <div className="flex items-start justify-between gap-4">
                <span className="rounded-full border border-primary/55 bg-background/65 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-[#ff6b78] backdrop-blur">
                  Featured · {spotlight.category}
                </span>
                <span className="home-event-price">₹{eventParticipationFee(spotlight)}</span>
              </div>

              <div className="max-w-xl">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-accent">
                  Enter the experience
                </p>
                <h3 className="mt-3 font-display text-4xl leading-[0.95] text-foreground sm:text-6xl">
                  {spotlight.name}
                </h3>
                <p className="mt-5 max-w-lg text-sm leading-7 text-foreground/70">
                  {spotlight.description}
                </p>
                <span className="mt-7 inline-flex items-center gap-3 text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-foreground">
                  View event details
                  <span className="home-card-arrow" aria-hidden="true">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </span>
              </div>
            </div>
          </Link>

          <div className="home-event-ledger overflow-hidden rounded-2xl border border-border bg-card/70">
            <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Programme highlights
              </p>
              <span className="font-display text-xl text-accent">
                {String(programmeRail.length).padStart(2, "0")}
              </span>
            </div>

            {programmeRail.map((event, index) => (
              <Link
                key={event.id}
                to="/events"
                search={{ event: event.id }}
                data-event={event.id}
                aria-label={`Explore ${event.name}`}
                className="home-event-ledger-row home-reveal-item group grid items-center gap-4 border-b border-border/75 p-4 outline-none last:border-b-0 focus-visible:bg-primary/10 sm:grid-cols-[6rem_1fr_auto] sm:p-5"
                style={{ animationDelay: `${index * 65}ms` }}
              >
                <div className="home-event-ledger-media relative aspect-[4/3] overflow-hidden rounded-lg bg-background">
                  <img
                    src={eventArtwork[event.id]}
                    srcSet={`${eventArtworkSmall[event.id]} 480w, ${eventArtwork[event.id]} 960w`}
                    sizes="96px"
                    alt={`Illustrative photo for ${event.name}`}
                    loading="lazy"
                    decoding="async"
                    width={320}
                    height={240}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                  />
                  <span className="absolute inset-0 bg-background/15 transition-colors group-hover:bg-transparent" />
                </div>

                <div className="min-w-0">
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#ff6b78]">
                    {event.category}
                  </p>
                  <h3 className="mt-1 line-clamp-2 font-display text-2xl text-foreground sm:truncate">
                    {event.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground lg:line-clamp-1">
                    {event.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="font-display text-xl text-accent">
                    ₹{eventParticipationFee(event)}
                  </span>
                  <span className="home-card-arrow" aria-hidden="true">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 flex justify-end">
          <Link to="/events" className="home-primary-cta inline-flex items-center gap-3">
            View events page <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
