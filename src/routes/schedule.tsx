import { ArrowRight, BellRing, CalendarClock, MapPin } from "lucide-react";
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
                Three days across academics, culture, sport and live stages. The official day-by-day
                programme is currently being curated.
              </p>
            </div>
            <div className="schedule-status-card" aria-label="Schedule publication status">
              <span className="schedule-status-pulse" aria-hidden="true" />
              <span>
                <small>Official timings</small>
                <strong>Awaiting the programme release</strong>
              </span>
            </div>
          </div>
        </section>

        {schedule.items.length === 0 ? (
          <section className="schedule-awaiting" aria-labelledby="schedule-awaiting-title">
            <div className="schedule-shell schedule-awaiting-grid">
              <div className="schedule-awaiting-copy">
                <span className="schedule-icon-frame" aria-hidden="true">
                  <BellRing />
                </span>
                <p className="schedule-kicker">Plan your three days</p>
                <h2 id="schedule-awaiting-title">The timeline is taking shape.</h2>
                <p>{schedule.emptyState}</p>
                <p className="schedule-awaiting-note">
                  Confirmed timings, venues, category filters and add-to-calendar links will appear
                  here as soon as the organising committee publishes the programme.
                </p>
                <div className="schedule-actions">
                  <Link to="/events" className="schedule-primary-action">
                    Explore confirmed events
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <Link to="/register" className="schedule-secondary-action">
                    Register as a delegate
                  </Link>
                </div>
              </div>

              <div className="schedule-day-stack" aria-label="Three-day schedule preview">
                {["01", "02", "03"].map((day, index) => (
                  <article key={day} className="schedule-day-card">
                    <span className="schedule-day-number">{18 + index}<small>December</small></span>
                    <span>
                      <small>Festival day {index + 1}</small>
                      <strong>Timings will appear here</strong>
                    </span>
                    <MapPin aria-hidden="true" />
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
