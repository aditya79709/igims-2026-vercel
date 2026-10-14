export const REGISTRATION_STORM_DURATION_MS = 6_000;

export function registrationBatTiming(index: number) {
  const delay = 0.72 + ((index * 7) % 16) * 0.028;
  const end = 4.95 + (index % 3) * 0.13;
  return { delay, duration: end - delay, end };
}

const smooth = (from: number, to: number, time: number) => {
  const value = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return value * value * (3 - 2 * value);
};

export function registrationWeatherEnvelope(time: number) {
  return {
    clouds: 0.48 + 0.52 * smooth(0, 0.95, time),
    rain: smooth(0.1, 1.0, time) * (1 - 0.82 * smooth(3.8, 5.25, time)),
    light: 0.45 + 0.55 * smooth(0.35, 1.5, time) - 0.25 * smooth(4.0, 5.3, time),
  };
}

const advances = [74, 66, 74, 66, 73, 74, 66, 73, 32, 74];
const durations = [0.28, 0.23, 0.26, 0.23, 0.3, 0.26, 0.23, 0.22, 0.15, 0.27];
// Upright inscription capitals, with fine terminal serifs rather than slanted
// geometric lettering. Each glyph keeps the same pen-stroke count and timing.
const letters = [
  "M59 47 V34 L56 40 C49 33 32 31 20 39 C6 49 6 88 20 98 C32 106 49 102 59 91",
  "M58 45 V37 H17 V101 H58 V93 M17 68 H48 V63",
  "M7 101 H15 V37 H7 H36 C66 37 66 68 36 68 H15 M33 68 L57 101 H64",
  "M58 45 V37 H17 V101 H58 V93 M17 68 H48 V63",
  "M7 101 H15 V37 H7 H35 C64 37 64 67 35 67 H15 M35 67 C67 67 68 101 35 101 H15",
  "M7 101 H15 V37 H7 H36 C66 37 66 68 36 68 H15 M33 68 L57 101 H64",
  "M58 45 V37 H17 V101 H58 V93 M17 68 H48 V63",
  "M4 37 H12 L52 101 H60 M60 37 H54 L10 101 H3",
  "M5 37 H23 H14 V101 H5 H23",
  "M1 101 H9 L33 36 L57 101 H65 M17 77 H48",
];

let nextLetter = 1.35;
export const registrationWriting = letters.map((letter, index) => {
  // One path per pen stroke: dash patterns otherwise restart at every M and
  // reveal disconnected strokes together. Brief lifts keep the tip continuous.
  const paths = letter
    .split(/(?=M)/)
    .map((path) => path.trim())
    .filter(Boolean);
  const lift = 0.024;
  const duration = (durations[index] - lift * (paths.length - 1)) / paths.length;
  const strokes = paths.map((path, stroke) => ({
    path,
    begin: Number((nextLetter + stroke * (duration + lift)).toFixed(3)),
    duration: Number(duration.toFixed(3)),
  }));
  nextLetter += durations[index] + 0.018;
  return {
    letter: "CEREBREXIA"[index],
    x: 8 + advances.slice(0, index).reduce((sum, width) => sum + width, 0),
    strokes,
  };
});
