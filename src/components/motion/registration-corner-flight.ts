// CSS follows these closed curves; no per-frame JavaScript or React updates.
export function registrationSwarmPath(width: number, height: number, index: number) {
  const cloudX = 0.06 + (((index * 7) % 16) / 15) * 0.88;
  const depth = ((index * 5) % 16) / 15;
  const drift = ((index * 11) % 16) / 15;
  const right = cloudX >= 0.5;
  const side = (x: number) => (right ? 1 - x : x);
  const direction = right ? 1 : -1;
  const emblemY = width > height && height <= 450 ? 0.15 : 0.26;
  const points = [
    [cloudX, 0.055 + (index % 4) * 0.027],
    [side(0.12 + drift * 0.06), 0.17 + depth * 0.04],
    [side(0.055 + depth * 0.035), 0.33 + drift * 0.08],
    [side(0.08 + drift * 0.07), 0.55 + depth * 0.32],
    [side(0.235 - drift * 0.045), 0.43 + depth * 0.1],
    [side(0.2 + depth * 0.04), emblemY + 0.025],
    [0.5 + direction * (0.04 + depth * 0.04), emblemY + 0.025 + drift * 0.035],
    [0.5 - direction * (0.065 + drift * 0.035), emblemY - 0.04 - depth * 0.035],
    [side(0.3 + drift * 0.1), 0.065 + ((index + 2) % 3) * 0.02],
  ];
  const format = (point: number[]) =>
    `${(point[0] * width).toFixed(2)} ${(point[1] * height).toFixed(2)}`;
  const at = (position: number) => points[(position + points.length) % points.length];
  // Shared tangents keep the cloud/edge/emblem transitions and wraparound smooth.
  const curves = points.map((point, position) => {
    const previous = at(position - 1);
    const next = at(position + 1);
    const after = at(position + 2);
    const first = point.map((value, axis) => value + (next[axis] - previous[axis]) * 0.14);
    const second = next.map((value, axis) => value - (after[axis] - point[axis]) * 0.14);
    return `C ${format(first)} ${format(second)} ${format(next)}`;
  });
  return `path("M ${format(points[0])} ${curves.join(" ")}")`;
}
