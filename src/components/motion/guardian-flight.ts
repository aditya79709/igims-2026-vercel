export type GuardianGeometry = {
  width: number;
  floor: number;
  x: number;
  y: number;
  size: number;
};

type Point = { x: number; y: number };
export const GUARDIAN_CYCLE_MS = 24000;
export const GUARDIAN_FLIGHT_FRACTION = 0.36;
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

// Sample the curves once. Web Animations moves the bats; React never updates per frame.
export function guardianFlightFrames(g: GuardianGeometry, index: number): Keyframe[] {
  const side = [1, -1, -1, 1, -1, 1, 1][index % 7];
  const spread = variation(index, 1);
  const depth = variation(index, 2);
  const rear = index < 4;
  const edge = side < 0 ? 30 + spread * 35 : g.width - 30 - spread * 35;
  const inner = g.x + side * g.size * (0.39 + spread * 0.025);
  const points = [
    { x: g.x + side * g.size * 0.23, y: g.y + g.size * (depth * 0.1) },
    { x: inner, y: g.y - g.size * (0.04 + depth * 0.07) },
    { x: edge, y: g.y + g.size * (0.03 + spread * 0.19) },
    { x: edge + side * -20, y: g.y + g.size * (0.37 + depth * 0.16) },
    { x: inner, y: g.y + g.size * (0.49 + spread * 0.06) },
    { x: g.x + side * g.size * 0.28, y: g.y + g.size * 0.22 },
  ];
  const frames: Keyframe[] = [];
  for (let step = 0; step <= 96; step++) {
    const progress = step / 96;
    const travelled = (1 - Math.cos(progress * Math.PI)) / 2;
    const point = along(points, travelled);
    const before = along(points, Math.max(0, travelled - 0.01));
    const after = along(points, Math.min(1, travelled + 0.01));
    const bank = clamp((after.y - before.y) * side * 1.6, -28, 28);
    const scale =
      (rear ? 0.18 : 0.26) +
      Math.sin(progress * Math.PI) * (rear ? 0.35 + depth * 0.2 : 0.55 + depth * 0.4);
    // Fade back into the silhouette before entering the face/title area.
    const opacity =
      clamp(Math.min(progress * 7, (0.96 - progress) * 5), 0, 1) * (rear ? 0.52 : 0.85);
    frames.push({
      offset: progress * GUARDIAN_FLIGHT_FRACTION,
      opacity,
      transform: `translate3d(${clamp(point.x, 25, g.width - 25).toFixed(2)}px, ${clamp(point.y, 90, g.floor - 28).toFixed(2)}px, 0) translate(-50%, -50%) rotate(${bank.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    });
  }
  frames.push({ ...frames[frames.length - 1], offset: 1, opacity: 0 });
  return frames;
}
