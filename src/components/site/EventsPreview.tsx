import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { events } from "@/data/festData";
import { eventCatalogue, eventCategories, eventParticipationFee } from "@/data/eventCatalogue";
import { eventArtwork, eventArtworkSmall } from "@/lib/event-artwork";
import "./home-event-showcase.css";

// One highlight per category, with the existing cultural feature first.
const featured = eventCategories
  .map((category) => eventCatalogue.find((event) => event.category === category))
  .filter((event): event is (typeof eventCatalogue)[number] => Boolean(event));
const spotlight = featured.find((event) => event.category === "Cultural") ?? featured[0];
const programme = [spotlight, ...featured.filter((event) => event.id !== spotlight.id)];

export function EventsPreview() {
  return (
    <section
      id="events-preview"
      className="home-section home-section-events home-chapter home-event-exhibition relative border-t border-border py-24 sm:py-28 lg:py-36"
      aria-labelledby="home-events-heading"
    >
      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">The line-up</p>
            <h2 id="home-events-heading" className="home-section-title">{events.heading}</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              {String(featured.length).padStart(2, "0")}
            </span>
            <p>{events.description}</p>
          </div>
        </header>

        <div className="home-event-exhibition-rule">
          <span>Programme highlights</span>
          <span>{String(featured.length).padStart(2, "0")} categories · One festival</span>
        </div>

        <div className="home-event-exhibition-grid">
          {programme.map((event, index) => {
            // Separate the subtitle visually without rewriting the canonical name.
            const subtitleStart = event.name.indexOf(" (");
            const name = subtitleStart < 0 ? event.name : event.name.slice(0, subtitleStart);
            const subtitle = subtitleStart < 0 ? "" : event.name.slice(subtitleStart);
            const isFeature = index === 0;
            return (
              <Link
                key={event.id}
                to="/events"
                search={{ event: event.id }}
                hash={`event-${event.id}`}
                data-event={event.id}
                data-motion-reveal
                aria-label={`Explore ${event.name}, participation fee ₹${eventParticipationFee(event)}`}
                className={`home-event-poster${isFeature ? " home-event-poster-feature" : ""}`}
              >
                <div className="home-event-poster-image">
                  <img
                    src={eventArtwork[event.id]}
                    srcSet={`${eventArtworkSmall[event.id]} 480w, ${eventArtwork[event.id]} 960w`}
                    sizes={index >= 2
                      ? "(min-width: 1280px) 294px, (min-width: 1024px) 25vw, (min-width: 600px) 50vw, 100vw"
                      : "(min-width: 1280px) 612px, (min-width: 600px) 50vw, 100vw"}
                    alt={`Illustrative artwork for ${event.name}`}
                    width={960}
                    height={isFeature ? 1200 : 720}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="home-event-poster-index" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <div className="home-event-poster-caption">
                  <div className="home-event-poster-meta">
                    <span>{isFeature ? "Featured · " : ""}{event.category}</span>
                    <span className="home-event-poster-fee">₹{eventParticipationFee(event)}</span>
                  </div>
                  <h3>
                    {name}
                    {subtitle && <span className="home-event-poster-subtitle">{subtitle}</span>}
                  </h3>
                  <p>{event.description}</p>
                  <span className="home-event-poster-action">
                    <span>Explore event</span>
                    <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <footer className="home-event-exhibition-footer">
          <p>Programme artwork is illustrative.</p>
          <Link to="/events" hash="event-catalogue" className="home-event-exhibition-all">
            View all events <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </footer>
      </div>
    </section>
  );
}
