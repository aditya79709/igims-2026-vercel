import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { mapWithConcurrency } from "../src/lib/bounded-work.ts";
import { createPublicReadCache } from "../src/lib/public-read-cache.ts";

test("public announcement reads are shared and refreshed, failures do not stick", async () => {
  let now = 0,
    reads = 0;
  const cache = createPublicReadCache({
    ttlMs: 30,
    retryMs: 3,
    fallback: [] as string[],
    now: () => now,
  });
  const load = async () => {
    reads++;
    return ["Public message"];
  };
  const result = await Promise.all(Array.from({ length: 50 }, () => cache(load)));
  assert.equal(reads, 1);
  assert.ok(result.every((value) => value[0] === "Public message"));
  now = 29;
  await cache(load);
  assert.equal(reads, 1);
  now = 31;
  await cache(load);
  assert.equal(reads, 2);
  now = 62;
  assert.deepEqual(
    await cache(async () => {
      throw new Error("offline");
    }),
    [],
  );
  now = 64;
  assert.deepEqual(await cache(load), []);
  now = 66;
  assert.deepEqual(await cache(load), ["Public message"]);
  assert.equal(reads, 3);
});

test("queue concurrency is bounded and output order is retained", async () => {
  let running = 0,
    peak = 0;
  const values = Array.from({ length: 25 }, (_, i) => i);
  const result = await mapWithConcurrency(values, 2, async (value) => {
    peak = Math.max(peak, ++running);
    await new Promise((resolve) => setTimeout(resolve, 1));
    running--;
    return value * 2;
  });
  assert.equal(peak, 2);
  assert.deepEqual(
    result,
    values.map((value) => value * 2),
  );
  assert.deepEqual(await mapWithConcurrency([], 2, async () => 1), []);
  await assert.rejects(() => mapWithConcurrency([1], 0, async () => 1));
});

test("manual notification retry preserves its payload and deduplication identity", async () => {
  const source = await readFile(new URL("../src/lib/admin.functions.ts", import.meta.url), "utf8");
  const retry = source.slice(
    source.indexOf("export const retryRegistrationNotification"),
    source.indexOf("export const deleteRegistration"),
  );
  assert.doesNotMatch(retry, /delivery_payload:\s*null|dedupe_key:/);
  assert.match(retry, /payloadPreserved: true/);
  assert.match(retry, /\.eq\("status", "failed"\)/);
  assert.match(retry, /isTrustedAdminRequest\(\)/);
  assert.match(retry, /hasAdminSession\(\)/);
});
