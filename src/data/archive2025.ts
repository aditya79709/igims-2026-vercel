import { eventCatalogue } from "@/data/eventCatalogue";
import { resolveHostedAssetUrl } from "@/lib/hosted-asset";
import sonuNigamPhoto from "@/assets/artists/artist-sonu-nigam.jpg";

/**
 * The 2025 archive is intentionally limited to evidence already present in
 * the project: the archived event catalogue, approved artist portraits, and
 * the original rewind image set. Attendance and college totals stay
 * unpublished until the organising committee provides a primary record.
 */
const rewindModules = import.meta.glob<{ default: { url: string } }>(
  "@/assets/rewind/*.jpg.asset.json",
  { eager: true },
);

export const archive2025Shots = Object.entries(rewindModules)
  .sort(
    ([a], [b]) =>
      Number(a.match(/rewind-(\d+)/)?.[1] ?? 0) - Number(b.match(/rewind-(\d+)/)?.[1] ?? 0),
  )
  .map(([, mod], index) => ({
    url: resolveHostedAssetUrl(mod.default.url),
    alt: `CEREBREXIA 2025 archive photograph ${index + 1} at IGIMS Patna`,
  }));

export const archive2025Artists = [
  {
    name: "Sonu Nigam",
    role: "Playback artist",
    billing: "Final-night headliner",
    description:
      "The marquee voice of CEREBREXIA 2025 brought the festival's final night to a defining close — an evening shaped by melody, nostalgia and a campus singing together.",
    image: sonuNigamPhoto,
    imageAlt: "Sonu Nigam performing live on the CEREBREXIA 2025 stage at IGIMS Patna",
    imageLabel: "Original 2025 performance photograph",
    featured: true,
  },
  {
    name: "Mohammad Irfan",
    role: "Playback artist",
    billing: "Live music",
    description:
      "A playback-led performance that extended the 2025 programme's run of live music and shared sing-along moments.",
    image: archive2025Shots[1].url,
    imageAlt: "CEREBREXIA 2025 live stage with performers, lights and pyrotechnics",
    imageLabel: "Original 2025 stage archive",
    featured: false,
  },
  {
    name: "Gaurav Kapoor",
    role: "Stand-up comedy",
    billing: "Comedy stage",
    description:
      "A stand-up set that gave the festival a sharper, lighter rhythm between its headline music nights.",
    image: archive2025Shots[22].url,
    imageAlt: "The CEREBREXIA 2025 audience facing the illuminated main stage",
    imageLabel: "Original 2025 crowd archive",
    featured: false,
  },
  {
    name: "Ablaze Band",
    role: "Live band",
    billing: "Band showcase",
    description:
      "A full-band performance that carried the energy of a live stage into the documented 2025 lineup.",
    image: archive2025Shots[13].url,
    imageAlt: "CEREBREXIA 2025 stage and crowd under a pyrotechnic display",
    imageLabel: "Original 2025 stage archive",
    featured: false,
  },
  {
    name: "Aryan Gala",
    role: "DJ set",
    billing: "After-dark set",
    description:
      "A DJ-led close built for the after-dark crowd and the final stretch of the 2025 celebration.",
    image: archive2025Shots[14].url,
    imageAlt: "CEREBREXIA 2025 after-dark crowd and stage lights",
    imageLabel: "Original 2025 after-dark archive",
    featured: false,
  },
] as const;

export const archive2025 = {
  dates: "26–30 November 2025",
  festivalDays: 5,
  eventListings: eventCatalogue.length,
  documentedActs: archive2025Artists.length,
  archiveFrames: archive2025Shots.length,
} as const;
