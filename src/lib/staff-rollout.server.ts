type Settings = Record<string, string | undefined>;

/** A test deployment accepts only its own Vercel origin and the designated QA identity. */
export function trustedStaffPreviewOrigin(origin: string, env: Settings = process.env) {
  return (
    env.STAFF_CHECKIN_TEST_MODE === "true" &&
    /^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? "") &&
    origin === `https://${env.VERCEL_URL}`
  );
}

export function testTeamAllowed(username: string | undefined, env: Settings = process.env) {
  if (env.STAFF_CHECKIN_TEST_MODE !== "true") return true;
  const expected = env.STAFF_CHECKIN_TEST_USERNAME ?? "";
  return /^[a-z0-9][a-z0-9._-]{2,39}$/.test(expected) && username === expected;
}

export function testGroupAllowed(delegateId: string, env: Settings = process.env) {
  if (env.STAFF_CHECKIN_TEST_MODE !== "true") return true;
  const expected = env.STAFF_GROUP_TEST_DELEGATE ?? "";
  return /^CRB26-[A-Z0-9]{6}$/.test(expected) && delegateId === expected;
}
