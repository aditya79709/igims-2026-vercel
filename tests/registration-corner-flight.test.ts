import assert from "node:assert/strict";
import test from "node:test";
import { registrationSwarmPath } from "../src/components/motion/registration-corner-flight.ts";
import {
  REGISTRATION_STORM_DURATION_MS,
  registrationBatTiming,
  registrationWeatherEnvelope,
  registrationWriting,
} from "../src/components/motion/registration-storm-timeline.ts";

test("bats emerge after clouds form and finish their route before the page handoff", () => {
  const starts = new Set<number>();
  for (let index = 0; index < 16; index++) {
    const timing = registrationBatTiming(index);
    starts.add(timing.delay);
    assert.ok(timing.delay >= 0.7 && timing.delay < 1.2);
    assert.ok(timing.duration > 3.7 && timing.duration < 4.6);
    assert.ok(Math.abs(timing.delay + timing.duration - timing.end) < 0.001);
    assert.ok(timing.end < 5.45);
  }
  assert.equal(starts.size, 16);
  assert.equal(REGISTRATION_STORM_DURATION_MS, 6_000);
});

test("the pen draws single subpaths in order and lifts between strokes", () => {
  assert.equal(registrationWriting.map((glyph) => glyph.letter).join(""), "CEREBREXIA");
  let previousEnd = 0;
  for (const glyph of registrationWriting) {
    for (const stroke of glyph.strokes) {
      assert.equal(stroke.path.match(/M/g)?.length, 1);
      assert.ok(stroke.begin > previousEnd);
      assert.ok(stroke.duration > 0.08 && stroke.duration < 0.3);
      previousEnd = stroke.begin + stroke.duration;
    }
  }
  assert.ok(previousEnd > 3.8 && previousEnd < 4);
});

test("rain builds then softens while the cloud volume remains present", () => {
  const opening = registrationWeatherEnvelope(0);
  const full = registrationWeatherEnvelope(2);
  const closing = registrationWeatherEnvelope(5.3);
  assert.equal(opening.rain, 0);
  assert.ok(full.rain > 0.99);
  assert.ok(closing.rain > 0.1 && closing.rain < 0.25);
  assert.ok(opening.clouds < full.clouds);
  assert.equal(full.clouds, closing.clouds);
  for (let time = 0; time <= 6; time += 0.01)
    for (const value of Object.values(registrationWeatherEnvelope(time)))
      assert.ok(value >= 0 && value <= 1);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [689, 853],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [844, 390],
  [568, 320],
  [600, 320],
]) {
  test(`sixteen varied cloud-to-edge swarm paths at ${width}×${height}`, () => {
    const paths = new Set<string>();
    const depths: number[] = [];
    const emblemY = height * (width > height && height <= 450 ? 0.15 : 0.26);
    for (let index = 0; index < 16; index++) {
      const path = registrationSwarmPath(width, height, index);
      assert.equal(path, registrationSwarmPath(width, height, index));
      assert.equal(
        path.match(/C /g)?.length,
        9,
        "One continuous curved route, not a corner circle",
      );
      paths.add(path);
      const numbers = [...path.matchAll(/-?\d+\.\d+/g)].map((match) => Number(match[0]));
      const points = numbers.reduce<number[][]>((result, value, position) => {
        if (position % 2 === 0) result.push([value]);
        else result.at(-1)!.push(value);
        return result;
      }, []);
      assert.ok(points[0][0] >= width * 0.05 && points[0][0] <= width * 0.95);
      assert.ok(points[0][1] >= height * 0.04 && points[0][1] <= height * 0.19);
      assert.deepEqual(
        points.at(-1),
        points[0],
        "Return to the same cloud pocket without teleporting",
      );
      for (const [x, y] of points) {
        assert.ok(
          x >= 0 && x <= width && y >= 0 && y <= height,
          "All cubic controls stay on screen",
        );
      }
      let nearestEmblem = Infinity;
      let deepest = 0;
      for (let segment = 0; segment < 9; segment++) {
        const start = points[segment * 3];
        const first = points[segment * 3 + 1];
        const second = points[segment * 3 + 2];
        const end = points[segment * 3 + 3];
        const nextFirst = points[segment === 8 ? 1 : segment * 3 + 4];
        for (let axis = 0; axis < 2; axis++) {
          assert.ok(
            Math.abs(end[axis] - second[axis] - (nextFirst[axis] - end[axis])) < 0.021,
            "Adjacent curves share a tangent, including the wraparound",
          );
        }
        for (let step = 0; step <= 20; step++) {
          const t = step / 20;
          const sample = start.map(
            (value, axis) =>
              (1 - t) ** 3 * value +
              3 * (1 - t) ** 2 * t * first[axis] +
              3 * (1 - t) * t ** 2 * second[axis] +
              t ** 3 * end[axis],
          );
          const [x, y] = sample;
          assert.ok(
            y < height * 0.38 || x <= width * 0.28 || x >= width * 0.72,
            "Lower flight remains at the edges, clear of the central title",
          );
          nearestEmblem = Math.min(
            nearestEmblem,
            Math.hypot((x - width / 2) / width, (y - emblemY) / height),
          );
          deepest = Math.max(deepest, y / height);
        }
      }
      assert.ok(nearestEmblem < 0.12, "Each route makes a varied pass around the emblem");
      assert.ok(deepest >= 0.55, "Bats roam into the middle or lower side region");
      depths.push(deepest);
    }
    assert.equal(paths.size, 16, "Every bat has its own deterministic trajectory");
    assert.ok(
      Math.max(...depths) - Math.min(...depths) > 0.25,
      "Different routes dip to different depths",
    );
  });
}
