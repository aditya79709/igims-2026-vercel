import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Plus, Search, X } from "lucide-react";

import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { WhatsAppEventHelp } from "@/components/site/WhatsAppFab";
import { EventsExperience } from "@/components/site/EventsExperience";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fest } from "@/data/festData";
import { useEventBasket } from "@/hooks/use-event-basket";
import { toggleEventBasket } from "@/lib/event-basket";
import { eventArtwork, eventArtworkSmall } from "@/lib/event-artwork";
import "@/components/site/event-basket.css";
import "@/components/site/edition-events.css";
import {
  eventCatalogue,
  eventCategories,
  eventParticipationFee,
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
  const [detailEvent, setDetailEvent] = useState<CatalogueEvent | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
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
  const openDetails = (event: CatalogueEvent, trigger: HTMLButtonElement) => {
    detailTrigger.current = trigger;
    setSelectionNotice("");
    setDetailEvent(event);
    setDetailsOpen(true);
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

  return (
    <div className={`events-universe edition-events ${showTray ? "has-registration-tray" : ""}`}>
      <Navbar />
      <main>
        <section
          className="events-hero"
          aria-labelledby="events-heading"
        >
          <div className="events-hero-ambient" aria-hidden="true" />
          <div className="events-hero-inner">
            <div className="events-hero-copy">
              <p className="events-kicker">
                <span /> The 2026 programme
              </p>
              <h1 id="events-heading">
                Find your{" "}
                <span>stage.</span>
              </h1>
              <p className="events-hero-intro">{description}</p>
              <div className="events-hero-actions">
                <Link to="/register" search={registrationSearch} className="events-text-action">
                  View Delegate Pass <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </div>
            <EventsExperience />
          </div>
        </section>

        <section className="events-catalogue-shell" id="event-catalogue" aria-label="Browse events">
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
              <span>{active === "All" ? "All categories" : active}</span>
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

          <div className="events-catalogue-tools">
          <div className="events-category-filters" role="group" aria-label="Filter events by category">
            {["All", ...eventCategories].map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActive(category)}
                aria-pressed={active === category}
                className={active === category ? "is-active" : ""}
              >
                {category} <span>{counts[category]}</span>
              </button>
            ))}
          </div>
          </div>
          <p className="events-pass-note">The three-day Delegate Pass and event participation fees are reviewed separately before payment.</p>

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
              <div key={`${active}:${query}`} className="events-card-grid">
                {filtered.map((event, index) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    eager={index < 3}
                    selected={selectedIds.has(event.id)}
                    onToggle={() => toggleEvent(event)}
                    onDetails={(trigger) => openDetails(event, trigger)}
                    revealIndex={index}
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
                <span /> Your CEREBREXIA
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
                Delegate registration <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </section>
        </section>
      </main>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent
          className="events-detail-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            detailTrigger.current?.focus();
          }}
        >
          {detailEvent && (
            <>
              <img
                className="events-detail-photo"
                src={eventArtwork[detailEvent.id] ?? categoryImage[detailEvent.category]}
                alt={`Illustrative photo for ${detailEvent.name}`}
                width={1024}
                height={640}
                decoding="async"
              />
              <div className="events-detail-body">
                <p className="events-detail-category">{detailEvent.category} · Programme illustration</p>
                <DialogTitle>{detailEvent.name}</DialogTitle>
                <DialogDescription>{detailEvent.description}</DialogDescription>
                <dl className="events-detail-facts">
                  <div><dt>Registration window</dt><dd>{detailEvent.regWindow}</dd></div>
                  <div><dt>Participation fee</dt><dd>₹{eventParticipationFee(detailEvent)}</dd></div>
                </dl>
                <button
                  type="button"
                  className="events-detail-add"
                  aria-pressed={selectedIds.has(detailEvent.id)}
                  onClick={() => toggleEvent(detailEvent)}
                >
                  {selectedIds.has(detailEvent.id) ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {selectedIds.has(detailEvent.id) ? "Added to registration" : "Add to registration"}
                </button>
                <p className="events-detail-feedback" role="status">{selectionNotice}</p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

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
          aria-label="Review your registration"
        >
          Review selection <ArrowRight aria-hidden="true" />
        </Link>
      </aside>

      <WhatsAppEventHelp raisedAboveTray={showTray} />
      <Footer />
    </div>
  );
}

function EventCard({
  event,
  eager,
  selected,
  onToggle,
  onDetails,
  revealIndex,
}: {
  event: CatalogueEvent;
  eager: boolean;
  selected: boolean;
  onToggle: () => void;
  onDetails: (trigger: HTMLButtonElement) => void;
  revealIndex: number;
}) {
  return (
    <article
      id={`event-${event.id}`}
      className={`events-card ${revealIndex < 6 ? "events-card-reveal" : ""}`}
      data-selected={selected}
      style={{ scrollMarginTop: "160px", animationDelay: `${Math.min(revealIndex, 5) * 25}ms` }}
    >
      <header className="events-card-heading">
        <span className="edition-event-category">{event.category}</span>
        <h2>
          <button type="button" onClick={(click) => onDetails(click.currentTarget)}>
            {event.name}<ArrowRight aria-hidden="true" />
          </button>
        </h2>
      </header>
      <button
        type="button"
        className="events-card-media"
        aria-label={`View details for ${event.name}`}
        onClick={(click) => onDetails(click.currentTarget)}
      >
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
          sizes="(max-width: 599px) 100vw, (max-width: 1199px) 50vw, 33vw"
          width={1024}
          height={640}
        />
        {selected && <span className="events-image-selected"><Check size={14} aria-hidden="true" /> In your selection</span>}
      </button>
      <div className="events-card-copy">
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
            {selected ? "Added" : "Add"}{" "}
            <span key={String(selected)} className="events-selection-icon">{selected ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
