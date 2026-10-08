import assert from "node:assert/strict";
import test from "node:test";
import {
  GUARDIAN_FLIGHT_FRACTION,
  guardianFlightFrames,
} from "../src/components/motion/guardian-flight.ts";

for (const width of [320, 390, 820, 1440, 1920]) {
  test(`guardian curves stay in their decorative area at ${width}px`, () => {
    const size = Math.min(width * 0.85, 504);
    const geometry = { width, size, floor: 180 + size, x: width / 2, y: 180 + size * 0.23 };
    for (let index = 0; index < (width < 768 ? 8 : 14); index++) {
      const frames = guardianFlightFrames(geometry, index);
      assert.equal(frames.length, 98);
      assert.equal(frames[0].opacity, 0);
      assert.equal(frames.at(-2)?.offset, GUARDIAN_FLIGHT_FRACTION);
      assert.equal(frames.at(-2)?.opacity, 0);
      assert.equal(frames.at(-1)?.offset, 1);
      assert.equal(frames.at(-1)?.opacity, 0, "Quiet interval must be invisible");
      assert.deepEqual(frames, guardianFlightFrames(geometry, index), "No random frame changes");
      for (const [i, frame] of frames.entries()) {
        assert.ok(!String(frame.transform).includes("NaN"));
        const match = String(frame.transform).match(/translate3d\(([-.\d]+)px, ([-.\d]+)px/);
        assert.ok(match);
        const [, x, y] = match.map(Number);
        assert.ok(x >= 0 && x <= width, `x=${x}`);
        assert.ok(y >= 90 && y <= geometry.floor - 28, `y=${y}`);
        assert.ok(Number(frame.opacity) >= 0 && Number(frame.opacity) <= 1);
        if (i) assert.ok(Number(frame.offset) > Number(frames[i - 1].offset));
        assert.deepEqual(Object.keys(frame).sort(), ["offset", "opacity", "transform"]);
      }
    }
  });
}
