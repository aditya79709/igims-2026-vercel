import { ArrowUpRight } from "lucide-react";

import { about, fest, institute } from "@/data/festData";
import { programmeImage } from "@/lib/programme-imagery";

const campus = programmeImage("campus");

export function About() {
  return (
    <section
      id="about"
      className="home-section home-about-section home-chapter defer-paint relative overflow-hidden border-t border-border py-24 sm:py-28 lg:py-36"
    >
      <span aria-hidden="true" className="home-chapter-watermark home-about-watermark">
        1983
      </span>

      <div className="relative mx-auto max-w-7xl px-5">
        <header className="home-section-header reveal-on-scroll">
          <div>
            <p className="home-section-kicker">{fest.type}</p>
            <h2 className="home-section-title">{about.heading}</h2>
          </div>
          <div className="home-section-note">
            <span aria-hidden="true" className="home-section-count">
              83
            </span>
            <p>{institute.statute}</p>
          </div>
        </header>

        <div className="home-about-editorial mt-14 sm:mt-16">
          <figure className="home-about-campus home-reveal-item relative min-h-[30rem] overflow-hidden rounded-2xl border border-border">
            <img
              src={campus.src}
              srcSet={campus.srcSet}
              sizes="(max-width: 767px) 100vw, 50vw"
              alt="Three-dimensional line-art rendering of the IGIMS Patna campus"
              loading="lazy"
              decoding="async"
              width={1600}
              height={1200}
              className="home-about-backdrop absolute inset-0 h-full w-full object-cover"
            />
            <span className="home-about-campus-vignette absolute inset-0" />
            <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-5 p-6 sm:p-8">
              <div>
                <p className="text-[0.56rem] font-semibold uppercase tracking-[0.3em] text-accent">
                  The host campus
                </p>
                <p className="mt-2 max-w-md font-display text-3xl leading-tight text-foreground sm:text-4xl">
                  {institute.name}
                </p>
              </div>
              <span className="hidden border-l border-accent/40 pl-5 text-right text-[0.58rem] uppercase leading-5 tracking-[0.2em] text-muted-foreground sm:block">
                Sheikhpura
                <br />
                Patna
              </span>
            </figcaption>
          </figure>

          <div className="home-about-copy home-reveal-item flex flex-col justify-between rounded-2xl border border-border bg-card/65 p-7 sm:p-9 lg:p-10">
            <div>
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.28em] text-primary">
                Where medicine meets culture
              </p>
              <p className="mt-6 text-[0.95rem] leading-8 text-muted-foreground">{about.body}</p>
              <p className="mt-7 font-display text-2xl leading-tight text-primary sm:text-3xl">
                {about.supportingLine}
              </p>
            </div>

            <a
              href={institute.website}
              target="_blank"
              rel="noreferrer"
              className="home-outline-cta mt-9 inline-flex w-fit items-center gap-3"
            >
              Visit igims.org <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <details className="home-institute-panel relative overflow-hidden rounded-2xl border border-border">
            <summary className="home-institute-summary">
              <span>IGIMS Patna — Institute at a glance</span>
              <span aria-hidden="true">+</span>
            </summary>
            <div className="relative p-7 sm:p-9 lg:p-10">
              <dl className="mt-8 grid gap-px overflow-hidden rounded-xl bg-border text-sm sm:grid-cols-2">
                {institute.facts.map((fact) => (
                  <div key={fact.label} className="home-institute-fact bg-background/80 p-4">
                    <dt className="text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                      {fact.label}
                    </dt>
                    <dd className="mt-2 leading-6 text-foreground">{fact.value}</dd>
                  </div>
                ))}
                <div className="home-institute-fact bg-background/80 p-4">
                  <dt className="text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                    Fest dates
                  </dt>
                  <dd className="mt-2 leading-6 text-foreground">{fest.dateDisplay}</dd>
                </div>
              </dl>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
