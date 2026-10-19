import { ArrowRight, CalendarClock } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { fest, schedule } from "@/data/festData";
import visitCss from "@/components/site/edition-visit.css?url";

const title = `Schedule | ${fest.name}`;
const description = `The day-by-day timeline of ${fest.name} at ${fest.institution}.`;

export const Route = createFileRoute("/schedule")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/schedule" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/schedule" }, { rel: "stylesheet", href: visitCss }],
  }),
  component: SchedulePage,
});

function SchedulePage() {
  return (
    <div className="schedule-page edition-schedule flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <section className="schedule-hero">
          <div className="schedule-hero-orbit" aria-hidden="true" />
          <div className="schedule-shell">
            <div className="schedule-hero-copy">
              <p className="schedule-kicker">The 2026 programme</p>
              <h1>{schedule.heading}</h1>
              <p className="schedule-date">
                <CalendarClock aria-hidden="true" />
                {fest.dateDisplay}
              </p>
              <p className="schedule-intro">
                Three days across academics, culture, sport and live stages at IGIMS Patna.
              </p>
            </div>
            <div className="schedule-status-card" aria-label="Schedule publication status">
              <span className="schedule-status-pulse" aria-hidden="true" />
              <span>
                <small>Official timings</small>
                <strong>{schedule.items.length === 0 ? schedule.emptyState : "The festival programme"}</strong>
              </span>
            </div>
          </div>
        </section>

        {schedule.items.length === 0 ? (
          <section className="schedule-awaiting" aria-labelledby="schedule-awaiting-title">
            <div className="schedule-shell schedule-awaiting-grid">
              <div className="schedule-awaiting-copy">
                <span className="schedule-icon-frame" aria-hidden="true">
                  <CalendarClock />
                </span>
                <p className="schedule-kicker">Plan your visit</p>
                <h2 id="schedule-awaiting-title">Start with what interests you.</h2>
                <p>Explore the events and evening programme, or check the accommodation guide before planning your stay.</p>
                <div className="schedule-actions">
                  <Link to="/events" className="schedule-primary-action">
                    Explore events
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <Link to="/pronites" className="schedule-secondary-action">
                    Explore Pronites
                  </Link>
                  <Link to="/accommodation" className="schedule-secondary-action">Accommodation guide</Link>
                </div>
              </div>

              <div className="schedule-day-stack" aria-label="Three-day schedule preview">
                {["01", "02", "03"].map((day, index) => (
                  <article key={day} className="schedule-day-card">
                    <span className="schedule-day-number">{18 + index}<small>December</small></span>
                    <span>
                      <small>Festival day {index + 1}</small>
                      <strong>{["Friday", "Saturday", "Sunday"][index]}</strong>
                    </span>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="schedule-awaiting" aria-label="Published programme">
            <div className="schedule-shell schedule-published-items">
              {schedule.items.map((item) => (
                <article key={`${item.eventId}-${item.date}-${item.startTime}`}>
                  <p>{item.date} · {item.startTime}–{item.endTime}</p>
                  <h2>{item.eventName}</h2>
                  <p>{item.category} · {item.venue}</p>
                  <p>{item.description}</p>
                  {item.registrationLink && <a href={item.registrationLink}>Registration details <ArrowRight size={16} aria-hidden="true" /></a>}
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
