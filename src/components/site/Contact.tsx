import { Instagram, Mail, MapPin, Phone } from "lucide-react";

import { contact } from "@/data/festData";

export function Contact() {
  const socials = Object.entries(contact.social);

  return (
    <section
      id="contact"
      className="home-section home-contact-section home-chapter defer-paint relative overflow-hidden border-t border-border bg-background py-20 text-foreground sm:py-24 lg:py-28"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent"
      />
      <span aria-hidden="true" className="home-chapter-watermark">
        Connect
      </span>
      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">Reach us</p>
            <h2 className="home-section-title">Contact</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              01
            </span>
            <p>
              For sponsorships, collaborations and press enquiries, get in touch with the CEREBREXIA
              organising committee.
            </p>
          </div>
        </header>

        <div className="home-contact-grid reveal-on-scroll mt-12 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="home-contact-panel rounded-2xl border border-border bg-card/50 p-7 sm:p-10 lg:p-12">
            <div className="flex items-end justify-between gap-5 border-b border-border pb-6">
              <div>
                <p className="text-[0.58rem] font-semibold uppercase tracking-[0.28em] text-primary">
                  Direct line
                </p>
                <p className="mt-2 font-display text-3xl text-foreground">Talk to the team</p>
              </div>
              <span className="font-display text-5xl text-foreground/[0.06]">CRB</span>
            </div>

            <ul className="home-contact-list mt-8 space-y-3 text-sm text-foreground/85">
              <li className="flex items-start gap-4 rounded-xl border border-border/70 bg-background/45 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/35 text-primary">
                  <MapPin size={15} />
                </span>
                <span className="pt-1.5 leading-6">{contact.address.join(", ")}</span>
              </li>
              <li className="flex items-center gap-4 rounded-xl border border-border/70 bg-background/45 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/35 text-primary">
                  <Mail size={15} />
                </span>
                <a
                  href={`mailto:${contact.email}`}
                  className="break-all transition-colors hover:text-accent"
                >
                  {contact.email}
                </a>
              </li>
              {contact.coordinators.map((coordinator) => (
                <li
                  key={coordinator.name}
                  className="flex items-center gap-4 rounded-xl border border-border/70 bg-background/45 p-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/35 text-primary">
                    <Phone size={15} />
                  </span>
                  <span>
                    {coordinator.name} —{" "}
                    <a
                      href={`https://wa.me/${coordinator.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-accent"
                    >
                      {coordinator.phone}
                    </a>
                  </span>
                </li>
              ))}
              {contact.social.instagram && (
                <li className="flex items-center gap-4 rounded-xl border border-border/70 bg-background/45 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/35 text-primary">
                    <Instagram size={15} />
                  </span>
                  <a
                    href={contact.social.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-accent"
                  >
                    @igimsfest on Instagram
                  </a>
                </li>
              )}
            </ul>

            <div className="mt-9">
              <p className="text-[0.58rem] uppercase tracking-[0.22em] text-muted-foreground">
                Social channels
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {socials.map(([key, url]) =>
                  url ? (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-4 py-2 text-[0.58rem] uppercase tracking-[0.2em] text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      {key}
                    </a>
                  ) : (
                    <span
                      key={key}
                      className="border border-dashed border-border px-4 py-2 text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground"
                    >
                      {key} — soon
                    </span>
                  ),
                )}
              </div>
            </div>
          </div>

          <div className="home-map-panel flex min-h-[31rem] flex-col rounded-2xl border border-border bg-card/60 p-5 sm:p-7">
            <div className="flex items-end justify-between gap-6 px-2 pb-5">
              <div>
                <p className="text-[0.58rem] font-semibold uppercase tracking-[0.28em] text-accent">
                  Sheikhpura · Patna
                </p>
                <p className="mt-2 font-display text-4xl text-foreground">Find us</p>
              </div>
              {contact.mapsUrl && (
                <a
                  href={contact.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[0.56rem] uppercase tracking-[0.2em] text-accent transition-colors hover:text-primary"
                >
                  Open in Maps ↗
                </a>
              )}
            </div>
            <iframe
              title="IGIMS Patna location map"
              loading="lazy"
              className="min-h-80 w-full flex-1 border border-border [filter:invert(0.92)_hue-rotate(180deg)_saturate(0.75)_contrast(0.9)]"
              src="https://www.google.com/maps?q=Indira%20Gandhi%20Institute%20of%20Medical%20Sciences%2C%20Sheikhpura%2C%20Bailey%20Road%2C%20Patna%20800014%2C%20Bihar&z=16&output=embed"
            />
            <p className="px-2 pt-5 text-xs leading-6 text-muted-foreground">
              {contact.address.join(", ")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
