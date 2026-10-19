import { ArrowUpRight } from "lucide-react";
import { archive2025 } from "@/data/archive2025";
import { stats } from "@/data/festData";
import { programmeImage } from "@/lib/programme-imagery";
import "./community-story.css";

const moments = [
  { image: "archive-crowd", label: "The audience", title: "A campus, together.", alt: "The audience at CEREBREXIA 2025 at IGIMS Patna" },
  { image: "world-cultural", label: "The performances", title: "Culture in motion.", alt: "A classical dance performance at CEREBREXIA 2025" },
  { image: "archive-stage", label: "The stage", title: "Nights to remember.", alt: "The illuminated CEREBREXIA 2025 stage at IGIMS Patna" },
] as const;
const facts = [
  { id: "days", label: "Festival days", value: archive2025.festivalDays, context: archive2025.dates },
  { id: "events", label: "Archived event listings", value: archive2025.eventListings, context: "Across six programme categories" },
  { id: "acts", label: "Documented stage acts", value: archive2025.documentedActs, context: "Music, comedy, band and DJ" },
  { id: "frames", label: "Original archive frames", value: archive2025.archiveFrames, context: "Preserved in the 2025 rewind" },
] as const;

export function Stats() {
  return (
    <section id="community" className="home-section home-stats-section community-story">
      <div className="community-story-inner">
        <header className="community-story-heading">
          <div>
            <p className="home-section-kicker">From the 2025 archive</p>
            <h2 className="home-section-title">{stats.heading}</h2>
          </div>
          <p>The people. The performances. The moments that brought the campus together.</p>
        </header>
        <div className="community-story-spread">
          {moments.map(moment => {
            const image = programmeImage(moment.image);
            return (
              <figure key={moment.image} className="community-story-moment">
                <img src={image.src} srcSet={image.srcSet} alt={moment.alt}
                  sizes="(max-width: 600px) 90vw, 34vw" width={960} height={640} loading="lazy" decoding="async" />
                <figcaption><span>{moment.label}</span><h3>{moment.title}</h3></figcaption>
              </figure>
            );
          })}
        </div>
        <div className="community-story-footer">
          <p>{stats.note}</p>
          <a href="#rewind">Explore the 2025 rewind <ArrowUpRight aria-hidden="true" /></a>
        </div>
        <details className="community-story-evidence">
          <summary>Verified archive details</summary>
          <dl>
            {facts.map(fact => (
              <div key={fact.id} data-stat={fact.id}>
                <dt>{fact.label}</dt>
                <dd data-archive-value={fact.value}>{fact.value}</dd>
                <dd>{fact.context}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </section>
  );
}
