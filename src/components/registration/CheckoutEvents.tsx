import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Tickets,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  eventCategories,
  eventParticipationFee,
  STANDARD_EVENT_FEE_INR,
  PREMIUM_EVENT_FEE_INR,
  type CatalogueEvent,
} from "@/data/eventCatalogue";

type EventSummary = { id: string; name: string; category: string; fee: number };
const PAGE_SIZE = 6;
const money = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** Only edits the existing selection; price validation remains on the registration server. */
export function CheckoutEvents({
  query,
  category,
  filteredEvents,
  selectedEvents,
  selectedEventIds,
  disabled,
  onQueryChange,
  onCategoryChange,
  onToggle,
  images,
}: {
  query: string;
  category: string;
  filteredEvents: CatalogueEvent[];
  selectedEvents: EventSummary[];
  selectedEventIds: string[];
  disabled: boolean;
  onQueryChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onToggle: (id: string) => void;
  images: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const events = filteredEvents.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const eventsTotal = selectedEvents.reduce((total, event) => total + event.fee, 0);

  function changePage(next: number) {
    setPage(next);
    listRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <section className="checkout-events-launch" aria-label="Event participation">
        <div className="checkout-events-intro">
          <span className="checkout-event-symbol">
            <Tickets aria-hidden="true" strokeWidth={1.6} />
          </span>
          <div>
            <h3>Make room for what you love.</h3>
            <p>
              Add individual events · {money(STANDARD_EVENT_FEE_INR)}–{money(PREMIUM_EVENT_FEE_INR)}{" "}
              per participant
            </p>
          </div>
        </div>
        <DialogTrigger asChild>
          <button type="button" disabled={disabled} className="checkout-browse-button">
            {selectedEvents.length ? "Add more events" : "Explore & add events"}
            <ArrowRight aria-hidden="true" />
          </button>
        </DialogTrigger>
        {selectedEvents.length > 0 ? (
          <div className="checkout-selected-events">
            <p>
              {selectedEvents.length} event{selectedEvents.length === 1 ? "" : "s"} added{" "}
              <strong>{money(eventsTotal)}</strong>
            </p>
            <ul tabIndex={0} aria-label="Your selected events">
              {selectedEvents.map((event) => (
                <li key={event.id}>
                  <span>{event.name}</span>
                  <strong>{money(event.fee)}</strong>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove selected ${event.name}`}
                    onClick={() => onToggle(event.id)}
                  >
                    <X aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
      <DialogContent
        className="checkout-event-dialog checkout-ui translate-y-0 min-[600px]:translate-y-[-50%]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
      >
        <DialogHeader className="checkout-event-dialog-heading">
          <p className="checkout-eyebrow">MAKE IT YOURS</p>
          <DialogTitle ref={titleRef} tabIndex={-1}>
            Find your next highlight.
          </DialogTitle>
          <DialogDescription>
            Choose your events. Each fee is per participant and separate from the Delegate Pass.
          </DialogDescription>
        </DialogHeader>
        <div className="checkout-event-filters">
          <label className="checkout-event-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              aria-label="Search events"
              placeholder="Search an event…"
              onChange={(e) => {
                onQueryChange(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <label className="checkout-event-category">
            <span className="sr-only">Event category</span>
            <select
              aria-label="Event category"
              value={category}
              onChange={(e) => {
                onCategoryChange(e.target.value);
                setPage(0);
              }}
            >
              <option value="All">All categories</option>
              {eventCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="checkout-event-results" ref={listRef}>
          <p className="checkout-event-count" role="status">
            {filteredEvents.length} event{filteredEvents.length === 1 ? "" : "s"} found
          </p>
          <div className="checkout-event-grid">
            {events.map((event) => {
              const selected = selectedEventIds.includes(event.id);
              return (
                <article
                  className={`checkout-event-card ${selected ? "is-selected" : ""}`}
                  key={event.id}
                >
                  <img
                    src={images[event.id]}
                    alt=""
                    width={80}
                    height={80}
                    loading="lazy"
                    decoding="async"
                  />
                  <div>
                    <p>{event.category}</p>
                    <h3>{event.name}</h3>
                    <strong>{money(eventParticipationFee(event))}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggle(event.id)}
                    aria-pressed={selected}
                    aria-label={`${selected ? "Remove" : "Add"} ${event.name}`}
                  >
                    {selected ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                    <span>{selected ? "Added" : "Add"}</span>
                  </button>
                </article>
              );
            })}
          </div>
          {!events.length ? (
            <div className="checkout-no-events">
              <Search aria-hidden="true" />
              <h3>No matching events</h3>
              <p>Try another name or category.</p>
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  onCategoryChange("All");
                  setPage(0);
                }}
              >
                Clear filters
              </button>
            </div>
          ) : null}
          {pages > 1 ? (
            <nav className="checkout-event-pagination" aria-label="Event catalogue pages">
              <button
                type="button"
                aria-label="Previous events"
                disabled={current === 0}
                onClick={() => changePage(current - 1)}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>
                Page {current + 1} of {pages}
              </span>
              <button
                type="button"
                aria-label="Next events"
                disabled={current === pages - 1}
                onClick={() => changePage(current + 1)}
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </div>
        <div className="checkout-event-dialog-footer">
          <div role="status">
            <strong>
              {selectedEvents.length} selected · {money(eventsTotal)}
            </strong>
            <span>Event total only</span>
          </div>
          <button type="button" className="checkout-primary-button" onClick={() => setOpen(false)}>
            Done <ArrowRight aria-hidden="true" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
