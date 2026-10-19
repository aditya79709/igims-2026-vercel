import { useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { eventArtwork, eventArtworkSmall } from "@/lib/event-artwork";
import { programmeWorlds } from "@/lib/programme-imagery";
import "./events-experience.css";

const scenes = [
  { id: "flamenco-group-dancing", category: "Cultural", alt: "Illustrative group dance performance" },
  { id: "clinical-quiz", category: "Academic", alt: "Illustrative clinical quiz" },
  { id: "aripan-rangoli", category: "Art", alt: "Illustrative rangoli artwork in progress" },
  { id: "athletics", category: "Sports", alt: "Illustrative athletics competition" },
  { id: "agora-debate", category: "Literary", alt: "Illustrative debate performance" },
  { id: "antakshari", category: "Informal", alt: "Illustrative campus singing game" },
] as const;

export function EventsExperience() {
  const [active, setActive] = useState(0);
  const move = (direction: number) => setActive(index => (index + direction + scenes.length) % scenes.length);

  return (
    <div className="events-experience" role="group" aria-roledescription="carousel"
      aria-label="Programme image gallery" data-active-index={active}
      onKeyDown={event => {
        if (event.key === "ArrowRight") move(1);
        else if (event.key === "ArrowLeft") move(-1);
        else if (event.key === "Home") setActive(0);
        else if (event.key === "End") setActive(scenes.length - 1);
        else return;
        event.preventDefault();
      }}>
      <div className="events-experience-stage">
        {scenes.map((scene, index) => {
          const distance = (index - active + scenes.length) % scenes.length;
          const slot = distance === scenes.length - 1 ? -1 : distance;
          const src = eventArtwork[scene.id] ?? programmeWorlds[scene.category].src;
          const small = eventArtworkSmall[scene.id];
          return (
            <div key={scene.id} className="events-experience-card" data-front={index === active}
              data-visible={slot >= 0 && slot <= 2} aria-hidden={index !== active}
              style={{ "--scene-slot": slot } as CSSProperties}>
              <img src={src} srcSet={small ? `${small} 480w, ${src} 960w` : undefined}
                sizes="(max-width: 767px) 85vw, 42vw" alt={scene.alt}
                width={960} height={640} decoding="async" loading={index > 2 ? "lazy" : "eager"} />
              <span className="events-experience-category">{scene.category}</span>
            </div>
          );
        })}
        <button type="button" className="events-experience-explore" onClick={() => move(1)}
          aria-label="Show next programme image">
          <span>Explore the programme</span><ArrowRight aria-hidden="true" />
        </button>
      </div>
      <div className="events-experience-controls">
        <button type="button" aria-label="Previous programme image" onClick={() => move(-1)}><ArrowLeft aria-hidden="true" /></button>
        <p role="status" aria-live="polite" aria-atomic="true">
          <span>{scenes[active].category}</span><span>{String(active + 1).padStart(2, "0")} / 06</span>
        </p>
        <div className="events-experience-dots" aria-hidden="true">
          {scenes.map((scene, index) => <i key={scene.id} data-active={active === index} />)}
        </div>
        <button type="button" aria-label="Next programme image" onClick={() => move(1)}><ArrowRight aria-hidden="true" /></button>
      </div>
      <p className="events-experience-note">Programme illustrations · Tap the image to explore six worlds.</p>
    </div>
  );
}
