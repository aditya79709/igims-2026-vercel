export type GuardianGeometry = {
  width: number;
  floor: number;
  x: number;
  y: number;
  size: number;
};

type Point = { x: number; y: number };
export const GUARDIAN_CYCLE_MS = 24000;
export const GUARDIAN_FLIGHT_FRACTION = 0.92;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const variation = (index: number, salt: number) => {
  const value = Math.sin(index * 73.31 + salt * 17.73) * 43758.5453;
  return value - Math.floor(value);
};

// A single C1-continuous spline: no direction changes at separate Bézier joins.
function along(points: Point[], progress: number): Point {
  const position = clamp(progress, 0, 0.999999) * (points.length - 1);
  const index = Math.floor(position);
  const t = position - index;
  const a = points[Math.max(0, index - 1)];
  const b = points[index];
  const c = points[index + 1];
  const d = points[Math.min(points.length - 1, index + 2)];
  const coordinate = (key: keyof Point) =>
    0.5 *
    (2 * b[key] +
      (-a[key] + c[key]) * t +
      (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * t * t +
      (-a[key] + 3 * b[key] - 3 * c[key] + d[key]) * t * t * t);
  return { x: coordinate("x"), y: coordinate("y") };
}

// Arc-length sampling keeps speed even through a turn. All geometry is prepared
// once; the browser interpolates transform/opacity without React frame updates.
export function guardianFlightFrames(g: GuardianGeometry, index: number): Keyframe[] {
  const side = index % 2 ? -1 : 1;
  const spread = variation(index, 1);
  const depth = variation(index, 2);
  const rear = index % 3 !== 0;
  const top = Math.max(130, g.y - g.size * 0.24);
  const edge = side < 0 ? -44 - spread * 20 : g.width + 44 + spread * 20;
  const lane = clamp(g.x + side * g.size * (0.68 + depth * 0.14), 28, g.width - 28);
  const shoulder = g.x + side * g.size * (0.46 + spread * 0.06);
  const points = [
    { x: edge, y: top + spread * 26 },
    { x: lane + side * g.size * 0.1, y: top + g.size * 0.07 },
    { x: shoulder, y: g.y + g.size * (0.14 + depth * 0.06) },
    { x: lane, y: g.y + g.size * (0.32 + spread * 0.08) },
    { x: lane + side * g.size * 0.16, y: g.y - g.size * 0.02 },
    { x: edge, y: top - 24 },
  ];
  const track = Array.from({ length: 385 }, (_, i) => along(points, i / 384));
  const lengths = [0];
  for (let i = 1; i < track.length; i++)
    lengths.push(
      lengths[i - 1] + Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y),
    );
  const total = lengths[lengths.length - 1];
  const atDistance = (progress: number) => {
    const target = clamp(progress, 0, 1) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i++;
    const mix = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return {
      x: track[i - 1].x + (track[i].x - track[i - 1].x) * mix,
      y: track[i - 1].y + (track[i].y - track[i - 1].y) * mix,
    };
  };
  const frames: Keyframe[] = [];
  for (let step = 0; step <= 128; step++) {
    const progress = step / 128;
    const point = atDistance(progress);
    const before = atDistance(progress - 0.008);
    const after = atDistance(progress + 0.008);
    const heading = Math.atan2(after.y - before.y, Math.abs(after.x - before.x) + 0.1);
    const bank = clamp(((heading * 180) / Math.PI) * 0.34 * side, -25, 25);
    const scale = (rear ? 0.42 : 0.66) + Math.sin(progress * Math.PI) * (rear ? 0.18 : 0.34);
    const opacity = clamp(Math.min(progress * 13, (1 - progress) * 13), 0, 1) * (rear ? 0.58 : 0.9);
    frames.push({
      offset: progress * GUARDIAN_FLIGHT_FRACTION,
      opacity,
      transform: `translate3d(${point.x.toFixed(2)}px, ${point.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${bank.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    });
  }
  frames.push({ ...frames[frames.length - 1], offset: 1, opacity: 0 });
  return frames;
}
