import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/integrations/supabase/fetch.server.ts";

test("Supabase server transport preserves signed user auth and removes only opaque key bearers", async () => {
  const received: Headers[] = [];
  const transport: typeof fetch = async (_input, init) => {
    received.push(new Headers(init?.headers));
    assert.ok(init?.signal);
    return Response.json({ ok: true });
  };
  const client = createSupabaseFetch("sb_secret_synthetic", transport);
  await client(
    new Request("https://example.invalid", {
      headers: { Authorization: "Bearer user.jwt.signature", "X-Test": "original" },
    }),
    { headers: { "X-Test": "override" } },
  );
  await client("https://example.invalid", {
    headers: { Authorization: "Bearer sb_secret_synthetic" },
  });
  await createSupabaseFetch("legacy.jwt.signature", transport)("https://example.invalid", {
    headers: { Authorization: "Bearer legacy.jwt.signature" },
  });
  assert.equal(received[0].get("authorization"), "Bearer user.jwt.signature");
  assert.equal(received[0].get("apikey"), "sb_secret_synthetic");
  assert.equal(received[0].get("x-test"), "override");
  assert.equal(received[1].get("authorization"), null);
  assert.equal(received[2].get("authorization"), "Bearer legacy.jwt.signature");
});

test("Supabase transport aborts stalled headers/body and never retries uncertain writes", async (t) => {
  let writes = 0;
  let reads = 0;
  const server = createServer((request, response) => {
    if (request.method === "POST") writes++;
    if (request.method === "GET") reads++;
    if (request.url === "/body") {
      response.writeHead(200, { "content-type": "application/json" });
      response.flushHeaders();
      response.write('{"unfinished":');
    }
    // Deliberately stalled local response. No external requests or secrets.
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const client = createSupabaseFetch("sb_secret_synthetic", fetch, 150);
  await assert.rejects(client(`${base}/headers`, { method: "POST" }), { name: "AbortError" });
  assert.equal(writes, 1);
  const response = await client(`${base}/body`);
  await assert.rejects(response.json(), (error: Error) =>
    ["TimeoutError", "AbortError"].includes(error.name),
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(client(new Request(`${base}/headers`, { signal: controller.signal })), {
    name: "AbortError",
  });
  await assert.rejects(client(`${base}/headers`, { signal: controller.signal }), {
    name: "AbortError",
  });
  const before = reads;
  const db = createClient(base, "sb_secret_synthetic", {
    global: { fetch: client },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await db.from("registrations").select("id");
  assert.ok(error);
  assert.match(error.message, /AbortError/);
  assert.equal(reads - before, 1, "The SDK must not retry a timed-out read with a fresh deadline");
});
