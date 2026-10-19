import { ArrowUpRight } from "lucide-react";

import { programmeImage, programmeWorlds } from "@/lib/programme-imagery";

const moments = [
  { ...programmeWorlds.Cultural, alt: "A performer at CEREBREXIA 2025", label: "On stage" },
  {
    ...programmeImage("archive-crowd"),
    alt: "The CEREBREXIA 2025 audience at IGIMS Patna",
    label: "In the crowd",
  },
  {
    ...programmeImage("archive-sports"),
    alt: "Students playing at CEREBREXIA 2025",
    label: "On the ground",
  },
] as const;

export function FestivalPulse({ cinematic = false }: { cinematic?: boolean }) {
  return (
    <section className="festival-pulse" aria-labelledby="festival-pulse-title">
      <div className="festival-pulse-inner">
        <div className="festival-pulse-intro">
          <p className="home-section-kicker">Real moments · IGIMS Patna</p>
          <h2 id="festival-pulse-title">The campus behind the celebration.</h2>
          <p>
            A glimpse of CEREBREXIA 2025 from the original festival archive. The next chapter begins
            here.
          </p>
          <a href="#rewind" className="festival-pulse-link">
            Explore the 2025 archive <ArrowUpRight aria-hidden="true" />
          </a>
        </div>

        <div className="festival-pulse-gallery" aria-label="Original CEREBREXIA 2025 photographs">
          {moments.map((moment, index) => (
            <figure key={moment.label} className="festival-pulse-frame">
              <img
                src={moment.src}
                srcSet={moment.srcSet}
                sizes={cinematic
                  ? `(max-width: 1023px) ${index === 0 ? 100 : 50}vw, (max-width: 1280px) 50vw, 640px`
                  : "(max-width: 639px) 50vw, 33vw"}
                alt={moment.alt}
                loading="lazy"
                decoding="async"
                width={800}
                height={520}
              />
              <figcaption>
                <span>2025 archive · 0{index + 1}</span>
                <strong>{moment.label}</strong>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
