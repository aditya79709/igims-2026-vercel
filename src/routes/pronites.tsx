import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Ticket } from "lucide-react";

import { Archive2025Spotlight } from "@/components/site/Archive2025Spotlight";
import { PageShell } from "@/components/site/PageShell";
import { ProNightLineup } from "@/components/site/ProNightLineup";
import { fest, pronites } from "@/data/festData";
import { programmeImage } from "@/lib/programme-imagery";
import "@/components/site/edition-events.css";

const stage2025 = programmeImage("archive-stage");

const title = `Pronites | ${fest.name}`;

export const Route = createFileRoute("/pronites")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: pronites.description },
      { property: "og:title", content: title },
      { property: "og:description", content: pronites.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/pronites" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/pronites" }],
  }),
  component: PronitesPage,
});

function PronitesPage() {
  return (
    <PageShell
      edition
      className="edition-pronites"
      eyebrow="Pronites"
      title={pronites.heading}
      description={pronites.description}
      mastheadVisual={
        <figure className="festival-masthead-photo">
          <img
            src={stage2025.src}
            srcSet={stage2025.srcSet}
            sizes="(max-width: 767px) 100vw, 58vw"
            alt="The illuminated CEREBREXIA 2025 stage and fireworks at IGIMS Patna"
            width={1036}
            height={1382}
            decoding="async"
          />
          <figcaption>CEREBREXIA 2025 archive · IGIMS Patna</figcaption>
        </figure>
      }
      editorial
    >
      <div id="overview" className="scroll-mt-28 space-y-10 lg:space-y-14">
        <aside className="edition-night-admission">
          <Ticket aria-hidden="true" />
          <div>
            <h2>One pass. Three evenings.</h2>
            <p>Opening Night, Star Night and Pro Night are included with a confirmed Three-Day Delegate
            Pass, subject to venue capacity and security verification.</p>
          </div>
          <Link to="/register">View Delegate Pass <ArrowRight aria-hidden="true" /></Link>
        </aside>

        <section
          id="lineup-2026"
          className="scroll-mt-28 space-y-8"
          aria-labelledby="lineup-2026-heading"
        >
          <div className="gilded-rule" />
          <div>
            <p className="edition-night-eyebrow">
              The next chapter · 2026
            </p>
            <h2
              id="lineup-2026-heading"
              className="mt-3 font-display text-4xl text-foreground sm:text-5xl"
            >
              Your nights at CEREBREXIA.
            </h2>
            <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-muted-foreground">
              The expected artist names are shown as text while promotional portraits remain
              withheld. Final artwork, billing and appearance details will follow the official
              committee reveal.
            </p>
          </div>

          <ProNightLineup />
        </section>

        <Archive2025Spotlight />
      </div>
    </PageShell>
  );
}
