// Presentation only: catalogue IDs, fees and registration remain independent.
const large = import.meta.glob<{ default: string }>("@/assets/festival-imagery/*-960.webp", {
  eager: true,
});
const small = import.meta.glob<{ default: string }>("@/assets/festival-imagery/*-480.webp", {
  eager: true,
});

export function programmeImage(name: string) {
  const prefix = `/src/assets/festival-imagery/${name}`;
  const src = large[`${prefix}-960.webp`].default;
  const thumbnail = small[`${prefix}-480.webp`].default;
  // Preserve smaller originals without upscaling; descriptors must match delivered pixels.
  const originalWidths: Record<string, number> = {
    "world-art": 720,
    "world-literary": 800,
    "archive-sports": 933,
  };
  const width = originalWidths[name] ?? 960;
  return { src, thumbnail, srcSet: `${thumbnail} 480w, ${src} ${width}w` };
}

export const programmeWorlds: Record<
  string,
  { src: string; srcSet: string; alt: string; archive: boolean }
> = {
  Academic: {
    ...programmeImage("world-academic"),
    alt: "Illustrative medical students discussing anatomy and clinical ideas",
    archive: false,
  },
  Cultural: {
    ...programmeImage("world-cultural"),
    alt: "A classical dance performance at CEREBREXIA 2025",
    archive: true,
  },
  Sports: {
    ...programmeImage("world-sports"),
    alt: "Illustrative runners competing on a campus sports ground",
    archive: false,
  },
  Pronites: {
    ...programmeImage("world-pronites"),
    alt: "Stage production and fireworks at CEREBREXIA 2025",
    archive: true,
  },
  Workshops: {
    ...programmeImage("world-workshops"),
    alt: "Illustrative medical students practising suturing skills",
    archive: false,
  },
  Informal: {
    ...programmeImage("world-informal"),
    alt: "Illustrative students taking part in a campus game evening",
    archive: false,
  },
  Art: {
    ...programmeImage("world-art"),
    alt: "Illustrative colourful rangoli artwork in progress",
    archive: false,
  },
  Literary: {
    ...programmeImage("world-literary"),
    alt: "Illustrative microphone, open book and quill for spoken-word events",
    archive: false,
  },
};
