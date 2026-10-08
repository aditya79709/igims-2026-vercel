import assert from "node:assert/strict";
import test from "node:test";

import { publicTurnstileSiteKey, turnstileConfiguration } from "../src/lib/turnstile.server.ts";

const OFFICIAL_ALWAYS_PASS_SECRET = "1x0000000000000000000000000000000AA";

function withEnvironment(
  values: Partial<
    Record<
      | "NODE_ENV"
      | "VERCEL_ENV"
      | "TURNSTILE_SECRET_KEY"
      | "VITE_TURNSTILE_SITE_KEY"
      | "TURNSTILE_SITE_KEY",
      string | undefined
    >
  >,
  assertion: () => void,
) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));

  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    assertion();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("Turnstile requires a server-only secret", () => {
  withEnvironment(
    {
      NODE_ENV: "test",
      VERCEL_ENV: undefined,
      TURNSTILE_SECRET_KEY: undefined,
    },
    () => {
      const configuration = turnstileConfiguration();
      assert.deepEqual(configuration.missing, ["TURNSTILE_SECRET_KEY"]);
      assert.equal(configuration.testSecret, false);
    },
  );
});

test("Cloudflare's official pass key is accepted only for local testing", () => {
  withEnvironment(
    {
      NODE_ENV: "test",
      VERCEL_ENV: undefined,
      TURNSTILE_SECRET_KEY: OFFICIAL_ALWAYS_PASS_SECRET,
    },
    () => {
      const configuration = turnstileConfiguration();
      assert.deepEqual(configuration.missing, []);
      assert.equal(configuration.testSecret, true);
      assert.equal(configuration.invalidProductionTestSecret, false);
    },
  );
});

test("Cloudflare test credentials are fail-closed in production", () => {
  withEnvironment(
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      TURNSTILE_SECRET_KEY: OFFICIAL_ALWAYS_PASS_SECRET,
    },
    () => {
      const configuration = turnstileConfiguration();
      assert.deepEqual(configuration.missing, ["TURNSTILE_SECRET_KEY"]);
      assert.equal(configuration.testSecret, true);
      assert.equal(configuration.invalidProductionTestSecret, true);
    },
  );
});

test("the public Turnstile site key remains available from the production runtime", () => {
  withEnvironment(
    {
      VITE_TURNSTILE_SITE_KEY: "production-public-site-key",
      TURNSTILE_SITE_KEY: "fallback-public-site-key",
    },
    () => assert.equal(publicTurnstileSiteKey(), "production-public-site-key"),
  );

  withEnvironment(
    {
      VITE_TURNSTILE_SITE_KEY: undefined,
      TURNSTILE_SITE_KEY: "fallback-public-site-key",
    },
    () => assert.equal(publicTurnstileSiteKey(), "fallback-public-site-key"),
  );
});
