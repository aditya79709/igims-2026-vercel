/**
 * Event photography is illustrative: only the separately labelled 2025 archive
 * documents an actual CEREBREXIA event. Keep the canonical event catalogue and
 * fees independent from visual asset changes.
 */
import { programmeImage } from "@/lib/programme-imagery";

const editorialImages = import.meta.glob<{ default: string }>(
  "@/assets/festival-imagery/*-960.webp",
  {
    eager: true,
  },
);

function byEventId(modules: Record<string, { default: string }>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(modules).map(([path, mod]) => [
      path
        .split("/")
        .pop()!
        .replace(/-960\.webp$/, ""),
      mod.default,
    ]),
  );
}

export const eventArtwork: Record<string, string> = byEventId(editorialImages);

// Six distinct, theme-matched highlights; reuse across discovery and checkout.
const highlights = {
  "abhinay-film-reenactment": "event-abhinay",
  "agora-debate": "event-agora",
  antakshari: "event-antakshari",
  "aripan-rangoli": "event-aripan",
  athletics: "event-athletics",
  "cine-seminar-psychiatry": "event-cine-seminar",
};
const thumbnailModules = import.meta.glob<{ default: string }>(
  "@/assets/festival-imagery/*-480.webp",
  { eager: true },
);
export const eventArtworkSmall: Record<string, string> = Object.fromEntries(
  Object.entries(thumbnailModules).map(([path, mod]) => [
    path
      .split("/")
      .pop()!
      .replace(/-480\.webp$/, ""),
    mod.default,
  ]),
);
for (const [id, name] of Object.entries(highlights)) {
  const image = programmeImage(name);
  eventArtwork[id] = image.src;
  eventArtworkSmall[id] = image.thumbnail;
}
