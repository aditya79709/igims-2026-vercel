import { createFileRoute } from "@tanstack/react-router";
import {
  BedDouble,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  ExternalLink,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";

import { programmeImage } from "@/lib/programme-imagery";
import { PageShell } from "@/components/site/PageShell";
import { accommodation, contact, fest } from "@/data/festData";
import visitCss from "@/components/site/edition-visit.css?url";

const title = `Accommodation | ${fest.name}`;
const description = accommodation.eligibility;
const room = programmeImage("room");
const campus = programmeImage("campus");
const accommodationRoom = room.src;
const igimsLineArt = campus.src;

export const Route = createFileRoute("/accommodation")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/accommodation" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/accommodation" }, { rel: "stylesheet", href: visitCss }],
  }),
  component: AccommodationPage,
});

function AccommodationPage() {
  const whatsappNumber = contact.coordinators[0]?.phone.replace(/\D/g, "") ?? "916200705425";
  const whatsappText = encodeURIComponent(
    "Hello Raj, I need information about CEREBREXIA 2026 accommodation.",
  );

  return (
    <PageShell
      edition
      className="edition-stay"
      eyebrow="Stay on campus · CEREBREXIA 2026"
      title={accommodation.heading}
      description={accommodation.eligibility}
      mastheadVisual={
        <figure className="festival-masthead-photo">
          <img
            src={igimsLineArt}
            srcSet={campus.srcSet}
            sizes="(max-width: 767px) 100vw, 44vw"
            alt="Stylised architectural illustration used to represent the festival campus"
            width={1400}
            height={788}
            decoding="async"
          />
          <figcaption>Illustrative campus image · final room details pending</figcaption>
        </figure>
      }
      editorial
    >
      <nav className="edition-visit-nav" aria-label="Accommodation guide">
        <span>Your stay, at a glance</span>
        <a href="#stay-overview">Overview</a>
        <a href="#stay-options">Stay arrangements</a>
        <a href="#stay-readiness">Before you apply</a>
        <a href="#stay-help">Get in touch</a>
      </nav>
      <section id="stay-overview" className="accommodation-feature overflow-hidden rounded-[2rem] border border-primary/25 bg-card shadow-[0_35px_100px_-70px_color-mix(in_oklab,var(--primary)_90%,transparent)]">
        <div className="relative min-h-[24rem]">
          <img
            src={accommodationRoom}
            srcSet={room.srcSet}
            sizes="100vw"
            width={960}
            height={640}
            decoding="async"
            alt="Conceptual shared campus accommodation prepared for festival delegates"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--background)_0%,color-mix(in_oklab,var(--background)_88%,transparent)_46%,color-mix(in_oklab,var(--background)_18%,transparent)_100%)]" />
          <div className="relative max-w-2xl px-6 py-12 sm:px-10 sm:py-16 lg:px-14">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-background/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-primary backdrop-blur">
              <BedDouble size={14} /> Separate stay arrangements
            </span>
            <h2 className="mt-6 font-display text-4xl leading-tight text-foreground sm:text-5xl">
              Rest securely between three unforgettable days.
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-7 text-foreground/75">
              Accommodation is planned for registered delegates who need a supervised place to stay
              during the festival. Allocation remains separate from Delegate Registration and begins
              only after the 2026 room inventory is confirmed.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${whatsappNumber}?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold uppercase tracking-[0.08em] text-primary-foreground"
              >
                <MessageCircle size={16} /> Ask Raj on WhatsApp
              </a>
              <a
                href={`mailto:${contact.email}?subject=CEREBREXIA%202026%20Accommodation`}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-border bg-background/70 px-5 text-xs font-semibold uppercase tracking-[0.08em] text-foreground backdrop-blur"
              >
                <Mail size={16} /> Email the team
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-border bg-primary/5 px-6 py-4 text-xs leading-6 text-muted-foreground sm:px-10">
          <strong className="text-foreground">Planning reference:</strong>{" "}
          {accommodation.referenceNote}
        </div>
      </section>

      <section id="stay-options" className="mt-8 grid gap-5 lg:grid-cols-2">
        {[accommodation.male, accommodation.female].map((block, index) => (
          <article
            key={block.title}
            className="overflow-hidden rounded-3xl border border-border bg-card"
          >
            <div className="relative h-40 overflow-hidden">
              <img
                src={index === 0 ? igimsLineArt : accommodationRoom}
                srcSet={index === 0 ? campus.srcSet : room.srcSet}
                sizes="(max-width: 1023px) 100vw, 50vw"
                decoding="async"
                alt={
                  index === 0
                    ? "Stylised IGIMS campus illustration"
                    : "Conceptual shared delegate room"
                }
                loading="lazy"
                className={`h-full w-full object-cover ${index === 0 ? "object-center" : "object-[center_58%]"}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" />
              <span className="absolute bottom-4 left-5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/25 bg-background/85 text-primary backdrop-blur">
                {index === 0 ? <BedDouble size={19} /> : <ShieldCheck size={19} />}
              </span>
            </div>
            <div className="p-6 sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                Reference room plan
              </p>
              <h2 className="mt-2 font-display text-3xl text-foreground">{block.title}</h2>
              <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {block.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"
                  >
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-primary" /> {point}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-2xl border border-border bg-background/55 p-4">
                <p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  Temporary contact routing
                </p>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {block.coordinator.name}
                </p>
                <a
                  href={`tel:${block.coordinator.phone.replace(/\s/g, "")}`}
                  className="mt-1 inline-block text-sm text-primary"
                >
                  Raj Bhardwaj · {block.coordinator.phone}
                </a>
              </div>
            </div>
          </article>
        ))}
      </section>

      <section id="stay-readiness" className="mt-8 grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <article className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
            How booking will work
          </p>
          <h2 className="mt-3 font-display text-3xl text-foreground">Application readiness</h2>
          <div className="mt-6 space-y-4">
            <ProcessStep
              icon={UserRoundCheck}
              number="01"
              title="Confirm your Delegate Registration"
              body="Only confirmed delegates will be eligible to request accommodation."
            />
            <ProcessStep
              icon={CalendarCheck2}
              number="02"
              title="Submit stay dates"
              body="Check-in, check-out, gender and number of nights will be collected when booking opens."
            />
            <ProcessStep
              icon={Mail}
              number="03"
              title="Wait for written confirmation"
              body="A request is not an allocation. Carry the final accommodation confirmation at check-in."
            />
          </div>
          <button
            type="button"
            disabled
            className="mt-7 w-full cursor-not-allowed rounded-xl border border-primary/25 bg-primary/10 px-5 py-4 text-xs font-semibold uppercase tracking-[0.08em] text-primary"
          >
            Booking opens after inventory confirmation
          </button>
        </article>

        <article className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="grid sm:grid-cols-2">
            <div className="p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                Bring at check-in
              </p>
              <h2 className="mt-3 font-display text-3xl text-foreground">Required documents</h2>
              <ul className="mt-6 space-y-3">
                {accommodation.checkInRequirements.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm leading-6 text-muted-foreground"
                  >
                    <KeyRound size={16} className="mt-1 shrink-0 text-primary" /> {item}
                  </li>
                ))}
              </ul>
              <div className="mt-7 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-6 text-muted-foreground">
                <Clock3 size={16} className="mb-2 text-amber-500" /> Quiet hours are observed from{" "}
                <strong className="text-foreground">11 PM to 7 AM</strong>.
              </div>
            </div>
            <div className="relative min-h-72 overflow-hidden border-t border-border sm:border-l sm:border-t-0">
              <img
                src={igimsLineArt}
                alt="Stylised line illustration of the IGIMS campus"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <MapPin size={15} className="text-primary" /> IGIMS, Sheikhpura, Patna
                </p>
                <a
                  href={contact.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-primary"
                >
                  Open campus map <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section className="mt-8 rounded-3xl border border-primary/25 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_7%,var(--card)),var(--card))] p-6 sm:p-9">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck size={20} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
              General Rules &amp; Regulations
            </p>
            <h2 className="mt-2 font-display text-3xl text-foreground">
              A safe and respectful stay
            </h2>
          </div>
        </div>
        <ol className="mt-7 grid gap-3 lg:grid-cols-2">
          {accommodation.rules.map((rule, index) => (
            <li
              key={rule}
              className="flex items-start gap-3 rounded-2xl border border-border bg-background/45 p-4 text-sm leading-6 text-muted-foreground"
            >
              <span className="font-mono text-xs font-semibold text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="stay-help" className="mt-8 flex flex-col gap-5 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4">
          <Sparkles size={20} className="mt-1 shrink-0 text-primary" />
          <div>
            <h2 className="font-display text-2xl text-foreground">Need accommodation help?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Speak directly with Raj Bhardwaj while the dedicated women&apos;s and men&apos;s desk
              coordinators are being finalised.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href={`mailto:${contact.email}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-xs font-semibold text-foreground"
          >
            <Mail size={15} /> {contact.email}
          </a>
          <a
            href={`https://wa.me/${whatsappNumber}?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            <MessageCircle size={15} /> WhatsApp
          </a>
        </div>
      </section>
    </PageShell>
  );
}

function ProcessStep({
  icon: Icon,
  number,
  title,
  body,
}: {
  icon: typeof UserRoundCheck;
  number: string;
  title: string;
  body: string;
}) {
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 rounded-2xl border border-border bg-background/45 p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon size={17} />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
          Step {number}
        </p>
        <h3 className="mt-1 text-sm font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}
