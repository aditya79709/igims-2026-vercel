import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  canEnableMessage,
  messageDisplayStatus,
} from "../src/components/admin/message-presentation.ts";
import {
  localOperationsMessages,
  localOperationsRegistrations,
} from "../src/components/admin/local-operations-fixtures.ts";

const now = Date.parse("2026-10-14T12:00:00Z");
const current = { is_active: true, starts_at: new Date(now - 1000).toISOString(), ends_at: null };

test("message labels respect the exact public publication window", () => {
  assert.equal(messageDisplayStatus(current, now), "Live");
  assert.equal(
    messageDisplayStatus({ ...current, starts_at: new Date(now).toISOString() }, now),
    "Live",
  );
  assert.equal(messageDisplayStatus({ ...current, is_active: false }, now), "Inactive");
  assert.equal(
    messageDisplayStatus({ ...current, starts_at: new Date(now + 1).toISOString() }, now),
    "Scheduled",
  );
  assert.equal(
    messageDisplayStatus({ ...current, ends_at: new Date(now).toISOString() }, now),
    "Expired",
  );
  assert.equal(
    messageDisplayStatus({ ...current, ends_at: new Date(now + 1).toISOString() }, now),
    "Live",
  );
  assert.equal(
    messageDisplayStatus({ ...current, starts_at: "invalid" }, now),
    "Schedule unavailable",
  );
  assert.equal(
    messageDisplayStatus({ ...current, ends_at: "invalid" }, now),
    "Schedule unavailable",
  );
  assert.equal(
    messageDisplayStatus({ ...current, ends_at: new Date(now - 2000).toISOString() }, now),
    "Schedule unavailable",
  );
});

test("enabling is offered only for a valid current window without mutating stored flags", () => {
  const inactive = { ...current, is_active: false };
  assert.equal(canEnableMessage(inactive, now), true);
  assert.equal(inactive.is_active, false);
  for (const message of [
    { ...current, ends_at: new Date(now).toISOString() },
    { ...current, starts_at: new Date(now + 1).toISOString() },
    { ...current, starts_at: "invalid" },
  ])
    assert.equal(canEnableMessage(message, now), false);
});

test("layout fixtures are synthetic, unique and cover longer history and payment states", () => {
  const messages = localOperationsMessages(now);
  assert.equal(messages.length, 14);
  assert.equal(new Set(messages.map((message) => message.id)).size, messages.length);
  assert.deepEqual(
    messages.slice(0, 3).map((message) => messageDisplayStatus(message, now)),
    ["Live", "Scheduled", "Expired"],
  );
  const records = localOperationsRegistrations(new Date(now).toISOString());
  assert.deepEqual(
    records.map((record) => record.payment_status),
    ["paid", "pending", "failed"],
  );
  assert.equal(new Set(records.map((record) => record.id)).size, records.length);
  for (const record of records) {
    assert.ok(record.email.endsWith("@example.invalid"));
    assert.equal(record.pass_token, "LOCAL-UI-PREVIEW-NOT-A-PASS");
    assert.equal(record.user_id, null);
    assert.equal(record.amount_due, 1199);
  }
});

test("presentation remains a private DEV preview with bounded-history wording", () => {
  const route = readFileSync(new URL("../src/routes/cerebrexia-ops.tsx", import.meta.url), "utf8");
  assert.match(route, /import\.meta\.env\.DEV && deps\.preview === "dashboard"/);
  assert.match(route, /announcements\.slice\(0, visibleMessages\)/);
  assert.match(route, /Show more messages/);
  assert.match(route, /recently loaded/);
  assert.doesNotMatch(route, /No delivery jobs have been created for this registration yet/);
  const accounts = readFileSync(
    new URL("../src/components/admin/AccountManager.tsx", import.meta.url),
    "utf8",
  );
  assert.match(accounts, /Website accounts/);
  assert.doesNotMatch(accounts, /<h2[^>]*>Signed-in accounts/);
});
