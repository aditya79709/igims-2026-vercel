import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyBasketChanges,
  EVENT_BASKET_KEY,
  getEventBasketSnapshot,
  parseEventBasket,
  syncRegistrationEventBasket,
  toggleEventBasket,
  validBasketIds,
} from "../src/lib/event-basket.ts";

test("basket accepts only unique catalogue IDs, never supplied prices or personal fields", () => {
  assert.deepEqual(validBasketIds(["clinical-quiz", "clinical-quiz", "unknown", 42]), [
    "clinical-quiz",
  ]);
  assert.deepEqual(
    parseEventBasket(
      '{"ids":["clinical-quiz","made-up"],"price":0,"email":"ignored","changes":{"clinical-quiz":true,"made-up":true,"football":"true"}}',
    ),
    { ids: ["clinical-quiz"], changes: { "clinical-quiz": true } },
  );
  assert.deepEqual(parseEventBasket("not-json"), { ids: [], changes: {} });
});

test("event changes merge with a draft without duplicates and respect removals", () => {
  assert.deepEqual(
    applyBasketChanges(["clinical-quiz", "suture-knot-so-easy"], {
      "clinical-quiz": false,
      football: true,
      unknown: true,
    }),
    ["suture-knot-so-easy", "football"],
  );
});

test("storage handoff is idempotent, refuses stale acknowledgements and has a memory fallback", () => {
  const target = new EventTarget();
  const values = new Map<string, string>();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  try {
    const before = getEventBasketSnapshot();
    toggleEventBasket("clinical-quiz");
    assert.equal(syncRegistrationEventBasket([], before), false);
    const pending = getEventBasketSnapshot();
    assert.equal(syncRegistrationEventBasket([], pending), false);
    assert.equal(syncRegistrationEventBasket(["clinical-quiz"], pending), true);
    assert.deepEqual(parseEventBasket(getEventBasketSnapshot()).changes, {});
    const committed = getEventBasketSnapshot();
    assert.equal(syncRegistrationEventBasket(["clinical-quiz"], committed), true);
    assert.equal(getEventBasketSnapshot(), committed);
    toggleEventBasket("clinical-quiz");
    assert.deepEqual(parseEventBasket(getEventBasketSnapshot()).ids, []);
    assert.ok(values.has(EVENT_BASKET_KEY));
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: () => null,
        setItem: () => {
          throw new Error("quota");
        },
      },
    });
    toggleEventBasket("football");
    assert.deepEqual(parseEventBasket(getEventBasketSnapshot()).ids, ["football"]);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
