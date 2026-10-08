import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, CircleHelp, Plus, Sparkles, TicketCheck } from "lucide-react";

import avatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { faqs } from "@/data/festData";
import { useCerebrexiaAccount } from "@/hooks/use-cerebrexia-account";

export function Faq() {
  const account = useCerebrexiaAccount("/");
  const registration = account.registration;
  const confirmed = Boolean(
    registration?.delegateId &&
    registration.passToken &&
    (registration.paymentStatus === "paid" || registration.paymentStatus === "test_paid"),
  );

  return (
    <section
      id="faq"
      className="home-section home-faq-section home-chapter defer-paint relative overflow-hidden border-t border-border py-20 sm:py-24 lg:py-28"
    >
      <span aria-hidden="true" className="home-chapter-watermark home-chapter-watermark-right">
        Answers
      </span>
      <div className="relative mx-auto max-w-7xl px-5">
        <div className="home-faq-editorial">
          <header className="home-faq-intro reveal-on-scroll">
            <div className="home-faq-intro-copy">
              <p className="home-section-kicker">Good to know</p>
              <h2 className="home-section-title">Frequently Asked Questions</h2>
              <p className="mt-6 max-w-2xl text-sm leading-7 text-muted-foreground">
                Clear answers for planning your arrival, participation and three-day experience.
              </p>
            </div>

            <div className="home-faq-sculpture" aria-hidden="true">
              <span className="home-faq-orbit home-faq-orbit-outer" />
              <span className="home-faq-orbit home-faq-orbit-inner" />
              <CircleHelp />
              <span className="home-faq-total">
                <strong>{String(faqs.length).padStart(2, "0")}</strong>
                answered
              </span>
            </div>
          </header>

          <div className="home-faq-list grid gap-3 xl:grid-cols-2">
            {faqs.map((faq, index) => (
              <details
                key={faq.q}
                className="home-reveal-item home-faq-item group overflow-hidden rounded-xl border border-border bg-card transition-colors duration-300 open:border-primary/45"
                style={{ animationDelay: `${index * 45}ms` }}
              >
                <summary className="grid min-h-20 cursor-pointer list-none grid-cols-[2.25rem_1fr_auto] items-center gap-4 p-5 font-display text-lg leading-snug text-foreground transition-colors marker:content-none group-open:text-primary sm:p-6">
                  <span className="text-sm text-accent/65">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{faq.q}</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-all duration-300 group-open:rotate-45 group-open:border-primary/50 group-open:text-primary">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </span>
                </summary>
                <p className="ml-[4.5rem] border-t border-border px-0 pb-6 pr-5 pt-4 text-sm leading-7 text-muted-foreground sm:ml-[5.25rem] sm:pr-7">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>

        <div
          id="registration-invitation"
          className="home-story-panel relative mt-14 overflow-hidden rounded-[2rem] border border-accent/30 bg-card px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-28 -top-36 h-96 w-96 rounded-full bg-primary/30 blur-3xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-accent/10 blur-3xl"
          />
          <div className="home-story-grid relative">
            <div className="home-story-copy max-w-3xl">
              <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.3em] text-accent">
                {confirmed ? (
                  <TicketCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {confirmed ? "Thank you for being part of CEREBREXIA" : "Your three-day story"}
              </p>
              <h3 className="mt-5 max-w-2xl font-display text-4xl leading-[1.02] text-foreground sm:text-6xl">
                {confirmed
                  ? "Your place at CEREBREXIA 2026 is confirmed."
                  : "Build the CEREBREXIA experience that feels like yours."}
              </h3>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground">
                {confirmed
                  ? "Thank you for joining a community where medicine meets creativity, courage and celebration. Your personal pass and event selections are ready in Profile."
                  : "Three days of ideas, competition, culture and unforgettable nights await. Choose a Delegate Pass, individual events, or combine both into one personal experience."}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                {confirmed ? (
                  <>
                    <Link
                      to="/profile"
                      search={{ preview: undefined }}
                      className="inline-flex min-h-12 items-center gap-2 bg-primary px-6 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-primary-foreground transition-transform duration-300 hover:-translate-y-0.5"
                    >
                      <TicketCheck className="h-4 w-4" aria-hidden="true" />
                      View my pass
                    </Link>
                    <Link
                      to="/schedule"
                      className="inline-flex min-h-12 items-center gap-2 border border-accent/45 px-6 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      Explore the schedule
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex min-h-12 items-center gap-2 bg-primary px-6 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-primary-foreground transition-transform duration-300 hover:-translate-y-0.5"
                    >
                      Build my CEREBREXIA experience
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/events"
                      className="inline-flex min-h-12 items-center border border-accent/45 px-6 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      Explore events
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="home-story-avatar-stage" aria-hidden="true">
              <span className="home-story-avatar-ring home-story-avatar-ring-one" />
              <span className="home-story-avatar-ring home-story-avatar-ring-two" />
              <span className="home-story-avatar-glow" />
              <img src={avatar} alt="" loading="lazy" decoding="async" width={384} height={384} />
              <span className="home-story-avatar-caption">Your pass · Your story</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
