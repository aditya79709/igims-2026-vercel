import test from "node:test";
import assert from "node:assert/strict";
import { checkpointLabel } from "../src/lib/checkpoint-label.ts";

test("checkpoint labels clarify each festival day without changing event keys", () => {
  for (const [day, date] of [
    [1, 18],
    [2, 19],
    [3, 20],
  ]) {
    assert.equal(
      checkpointLabel(`day:2026-12-${date}`, "Database date"),
      `Day ${day} · ${date} December`,
    );
  }
  assert.equal(checkpointLabel("event:drama", "Drama"), "Drama");
  assert.equal(checkpointLabel("day:2027-12-18", "Another edition"), "Another edition");
  assert.equal(checkpointLabel(undefined, "Unknown checkpoint"), "Unknown checkpoint");
});
