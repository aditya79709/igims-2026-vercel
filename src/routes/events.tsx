import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, Check, Plus, Search, Ticket, X } from "lucide-react";

import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { WhatsAppEventHelp } from "@/components/site/WhatsAppFab";
import { fest } from "@/data/festData";
import { useEventBasket } from "@/hooks/use-event-basket";
import { toggleEventBasket } from "@/lib/event-basket";
import { eventArtwork, eventArtworkSmall } from "@/lib/event-artwork";
import { programmeWorlds } from "@/lib/programme-imagery";
import "@/components/site/event-basket.css";
import {
  eventCatalogue,
  eventCategories,
  eventParticipationFee,
  PREMIUM_EVENT_FEE_INR,
  STANDARD_EVENT_FEE_INR,
  type CatalogueEvent,
} from "@/data/eventCatalogue";

import catAcademic from "@/assets/cat-academic.jpg";
import catArt from "@/assets/cat-art.jpg";
import catCultural from "@/assets/cat-cultural.jpg";
import catInformal from "@/assets/cat-informal.jpg";
import catLiterary from "@/assets/cat-literary.jpg";
import catSports from "@/assets/cat-sports.jpg";

const categoryImage: Record<string, string> = {
  Academic: catAcademic,
  Art: catArt,
  Cultural: catCultural,
  Informal: catInformal,
  Literary: catLiterary,
  Sports: catSports,
};

// Dedicated artwork for the six category portals. Keep this separate from the
// catalogue fallback imagery so this visual refresh cannot alter event data or
// the images attached to individual event cards.
const categoryPortalImage: typeof programmeWorlds = {
  Academic: programmeWorlds.Academic,
  Art: programmeWorlds.Art,
  Cultural: programmeWorlds.Cultural,
  Informal: programmeWorlds.Informal,
  Literary: programmeWorlds.Literary,
  Sports: programmeWorlds.Sports,
};

const heroEventIds = [
  "clinical-quiz",
  "flamenco-group-dancing",
  "football",
  "chitraganga-painting",
] as const;

const heroEvents = heroEventIds
  .map((id) => eventCatalogue.find((event) => event.id === id))
  .filter((event): event is CatalogueEvent => Boolean(event));

const description = `${eventCatalogue.length} competitions across academics, culture, art, sports, literary and informal categories at ${fest.name}.`;
const title = `Events | ${fest.name}`;

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/events" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/events" }],
  }),
  component: EventsPage,
});

function EventsPage() {
  const basket = useEventBasket();
  const [selectionNotice, setSelectionNotice] = useState("");
  const [active, setActive] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [catalogueStarted, setCatalogueStarted] = useState(false);
  const catalogueRef = useRef<HTMLDivElement>(null);
  const selectedIds = useMemo(() => new Set(basket.ids), [basket.ids]);
  const eventTotal = eventCatalogue.reduce(
    (total, event) => total + (selectedIds.has(event.id) ? eventParticipationFee(event) : 0),
    0,
  );
  const showTray = catalogueStarted || basket.ids.length > 0;
  const registrationSearch = basket.hasChanges ? { new: "pass" as const } : {};
  const toggleEvent = (event: CatalogueEvent) => {
    const updated = toggleEventBasket(event.id);
    setSelectionNotice(
      `${event.name} ${updated.ids.includes(event.id) ? "added to" : "removed from"} your registration.`,
    );
  };

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return eventCatalogue.filter(
      (event) =>
        (active === "All" || event.category === active) &&
        (normalizedQuery === "" ||
          event.name.toLowerCase().includes(normalizedQuery) ||
          event.description.toLowerCase().includes(normalizedQuery)),
    );
  }, [active, query]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: eventCatalogue.length };
    for (const event of eventCatalogue) map[event.category] = (map[event.category] ?? 0) + 1;
    return map;
  }, []);

  useEffect(() => {
    const catalogue = catalogueRef.current;
    if (!catalogue) return;

    const observer = new IntersectionObserver(
      ([entry]) => setCatalogueStarted(entry.isIntersecting || entry.boundingClientRect.top < 120),
      { rootMargin: "-76px 0px 0px", threshold: 0 },
    );
    observer.observe(catalogue);
    return () => observer.disconnect();
  }, []);

  const resetFilters = () => {
    setActive("All");
    setQuery("");
  };

  const handleHeroPointer = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || !window.matchMedia("(hover: hover)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    event.currentTarget.style.setProperty("--events-parallax-x", x.toFixed(3));
    event.currentTarget.style.setProperty("--events-parallax-y", y.toFixed(3));
  };

  const resetHeroPointer = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--events-parallax-x", "0");
    event.currentTarget.style.setProperty("--events-parallax-y", "0");
  };

  return (
    <div className={`events-universe ${showTray ? "has-registration-tray" : ""}`}>
      <Navbar />
      <WhatsAppEventHelp raisedAboveTray={showTray} />
      <main>
        <section
          className="events-hero"
          aria-labelledby="events-heading"
          onPointerMove={handleHeroPointer}
          onPointerLeave={resetHeroPointer}
        >
          <div className="events-hero-ambient" aria-hidden="true" />
          <div className="events-hero-inner">
            <div className="events-hero-copy">
              <p className="events-kicker">
                <span /> CEREBREXIA 2026 · THE LINE-UP
              </p>
              <h1 id="events-heading">
                Almanac
                <span>of Events</span>
              </h1>
              <p className="events-hero-intro">{description}</p>
              <p className="events-imagery-note">
                Programme photos are illustrative. The labelled 2025 archive shows the real
                festival.
              </p>

              <div className="events-hero-index" role="group" aria-label="Festival event index">
                <div>
                  <strong>{eventCatalogue.length}</strong>
                  <span>Events</span>
                </div>
                <div>
                  <strong>{eventCategories.length}</strong>
                  <span>Worlds</span>
                </div>
                <div>
                  <strong>03</strong>
                  <span>Days</span>
                </div>
              </div>

              <div className="events-hero-actions">
                <a href="#event-catalogue" className="events-primary-action">
                  Explore the catalogue <ArrowDown aria-hidden="true" />
                </a>
                <Link to="/register" search={registrationSearch} className="events-text-action">
                  View BR <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div
              className="events-hero-montage"
              role="group"
              aria-label="A selection of CEREBREXIA events"
            >
              <div className="events-orbit" aria-hidden="true" />
              {heroEvents.map((event, index) => (
                <figure
                  key={event.id}
                  className={`events-hero-frame events-hero-frame-${index + 1}`}
                >
                  <img
                    src={eventArtwork[event.id] ?? categoryImage[event.category]}
                    srcSet={
                      eventArtworkSmall[event.id]
                        ? `${eventArtworkSmall[event.id]} 480w, ${eventArtwork[event.id]} 960w`
                        : undefined
                    }
                    sizes="(max-width: 767px) 42vw, 320px"
                    alt={`Illustrative photo for ${event.name}, a ${event.category} event`}
                    width={1024}
                    height={640}
                    decoding="async"
                    fetchPriority={index === 0 ? "high" : "auto"}
                  />
                  <figcaption>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span>{event.name}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          <div className="events-pass-ribbon">
            <div className="events-pass-ribbon-inner">
              <div className="events-pass-mark" aria-hidden="true">
                <Ticket />
              </div>
              <div>
                <p>Build your festival</p>
                <h2>Delegate Pass + the events you choose</h2>
              </div>
              <p className="events-pass-explainer">
                The three-day Delegate Pass and competition or workshop participation fees are shown
                separately before payment.
              </p>
              <Link to="/register" search={registrationSearch}>
                View Delegate Pass <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="events-catalogue-shell" id="event-catalogue">
          <div className="events-section-heading">
            <div>
              <p className="events-kicker">
                <span /> CHOOSE YOUR WORLD
              </p>
              <h2>
                Six disciplines.
                <br />
                One electric programme.
              </h2>
            </div>
            <p>
              Move through every published category, then add the competitions and workshops that
              match your CEREBREXIA experience.
            </p>
          </div>

          <div className="events-category-rail" role="group" aria-label="Filter events by category">
            {eventCategories.map((category, index) => {
              const isActive = active === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActive(category)}
                  aria-pressed={isActive}
                  data-category={category.toLowerCase()}
                  className={`events-category-portal ${isActive ? "is-active" : ""}`}
                >
                  <img
                    src={categoryPortalImage[category].src}
                    srcSet={categoryPortalImage[category].srcSet}
                    sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 17vw"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    width={768}
                    height={512}
                  />
                  <span className="events-category-shade" />
                  <span className="events-category-index">0{index + 1}</span>
                  <span className="events-category-copy">
                    <strong>{category}</strong>
                    <span>{counts[category] ?? 0} events</span>
                    {categoryPortalImage[category].archive && <small>2025 archive</small>}
                  </span>
                  <ArrowRight className="events-category-arrow" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="events-command-bar" role="search">
            <div className="events-search-field">
              <Search aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search all events…"
                aria-label="Search events"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                  <X aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="events-command-status" aria-live="polite">
              <span>{active === "All" ? "All worlds" : active}</span>
              <strong>
                {filtered.length} <small>/ {eventCatalogue.length}</small>
              </strong>
              <span>events</span>
            </div>
            {(active !== "All" || query) && (
              <button type="button" className="events-clear-filters" onClick={resetFilters}>
                Clear filters
              </button>
            )}
          </div>

          <div
            ref={catalogueRef}
            className="events-results"
            role="region"
            aria-label="Event catalogue results"
          >
            <div className="events-results-heading">
              <p>{active === "All" ? "Complete programme" : `${active} programme`}</p>
              <span>{filtered.length} published events</span>
            </div>
            <p className="events-selection-feedback" role="status" aria-live="polite">
              {selectionNotice ||
                "Add events here. Your selections will appear automatically in registration."}
            </p>

            {filtered.length === 0 ? (
              <div className="events-empty-state">
                <Search aria-hidden="true" />
                <h2>No events found</h2>
                <p>Try a different event name or return to the complete programme.</p>
                <button type="button" onClick={resetFilters}>
                  View all events
                </button>
              </div>
            ) : (
              <div className="events-card-grid">
                {filtered.map((event, index) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    eager={index < 3}
                    selected={selectedIds.has(event.id)}
                    onToggle={() => toggleEvent(event)}
                  />
                ))}
              </div>
            )}
          </div>

          <section className="events-finale" aria-labelledby="events-finale-title">
            <div className="events-finale-media" aria-hidden="true">
              <img
                src={eventArtwork["got-talent"] ?? categoryImage.Cultural}
                alt=""
                loading="lazy"
                decoding="async"
                width={1024}
                height={640}
              />
              <img
                src={eventArtwork["clinical-quiz"] ?? categoryImage.Academic}
                alt=""
                loading="lazy"
                decoding="async"
                width={1024}
                height={640}
              />
            </div>
            <div className="events-finale-copy">
              <p className="events-kicker">
                <span /> YOUR CEREBREXIA
              </p>
              <h2 id="events-finale-title">
                Three days.
                <br />
                Built your way.
              </h2>
              <p>
                Begin with the Delegate Pass for the three-day festival experience, then add every
                competition or workshop you want. Your complete selection is reviewed before
                payment.
              </p>
              <Link to="/register" search={registrationSearch} className="events-primary-action">
                View BR <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </section>
        </section>
      </main>

      <aside
        className={`events-registration-tray ${showTray ? "is-visible" : ""}`}
        aria-hidden={!showTray}
      >
        <div>
          <span>
            {basket.ids.length
              ? `${basket.ids.length} event${basket.ids.length === 1 ? "" : "s"} selected`
              : "Basic Registration"}
          </span>
          <strong>
            {basket.ids.length
              ? `₹${eventTotal.toLocaleString("en-IN")} · Events`
              : `Events from ₹${STANDARD_EVENT_FEE_INR}`}
          </strong>
        </div>
        <Link
          to="/register"
          search={registrationSearch}
          tabIndex={showTray ? 0 : -1}
          aria-label="View BR — Basic Registration"
        >
          View BR <ArrowRight aria-hidden="true" />
        </Link>
      </aside>

      <Footer />
    </div>
  );
}

function EventCard({
  event,
  eager,
  selected,
  onToggle,
}: {
  event: CatalogueEvent;
  eager: boolean;
  selected: boolean;
  onToggle: () => void;
}) {
  const handlePointerMove = (pointerEvent: PointerEvent<HTMLElement>) => {
    if (
      pointerEvent.pointerType === "touch" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    const rect = pointerEvent.currentTarget.getBoundingClientRect();
    const x = (pointerEvent.clientX - rect.left) / rect.width;
    const y = (pointerEvent.clientY - rect.top) / rect.height;
    const style = pointerEvent.currentTarget.style;
    style.setProperty("--card-tilt-y", `${((x - 0.5) * 4).toFixed(2)}deg`);
    style.setProperty("--card-tilt-x", `${((0.5 - y) * 4).toFixed(2)}deg`);
  };

  const resetPointer = (pointerEvent: PointerEvent<HTMLElement>) => {
    const style = pointerEvent.currentTarget.style;
    style.setProperty("--card-tilt-y", "0deg");
    style.setProperty("--card-tilt-x", "0deg");
  };

  return (
    <article
      className="events-card"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      style={
        {
          "--card-tilt-x": "0deg",
          "--card-tilt-y": "0deg",
        } as CSSProperties
      }
    >
      <div className="events-card-media">
        <img
          src={eventArtwork[event.id] ?? categoryImage[event.category]}
          srcSet={
            eventArtworkSmall[event.id]
              ? `${eventArtworkSmall[event.id]} 480w, ${eventArtwork[event.id]} 960w`
              : undefined
          }
          alt={`Illustrative photo for ${event.name}, a ${event.category} event`}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          decoding="async"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          width={1024}
          height={640}
        />
        <span className="events-card-category">{event.category}</span>
        <span className="events-card-price">₹{eventParticipationFee(event)}</span>
      </div>
      <div className="events-card-copy">
        <h2>{event.name}</h2>
        <p>{event.description}</p>
        <div className="events-card-footer">
          <span>Participation fee · ₹{eventParticipationFee(event)}</span>
          <button
            type="button"
            className="events-add-button"
            aria-pressed={selected}
            aria-label={`${selected ? "Remove" : "Add"} ${event.name} ${selected ? "from" : "to"} registration`}
            onClick={onToggle}
          >
            {selected ? "Added" : "Add event"}{" "}
            {selected ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
          </button>
        </div>
      </div>
    </article>
  );
}
