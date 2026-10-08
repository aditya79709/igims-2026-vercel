import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";

const source = await readFile(new URL("../src/routes/cerebrexia-ops.tsx", import.meta.url), "utf8");
const handlers = [
  ["confirmSelectedCashPayment", "async function approveSelectedOnlinePayment"],
  ["approveSelectedOnlinePayment", "async function permanentlyDeleteRegistration"],
  ["permanentlyDeleteRegistration", "async function retryNotification"],
  ["retryNotification", "return (\n    <PageShell"],
] as const;

function handler(name: string, next: string, preview: boolean, reject: boolean) {
  const start = source.indexOf(`  async function ${name}`);
  const end = source.indexOf(`  ${next}`, start);
  assert.ok(start >= 0 && end > start, `Handler ${name} must exist`);
  const compiled = transpileModule(source.slice(start, end), {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  const state = { calls: 0, writes: 0, busy: [] as unknown[], notices: [] as string[] };
  const request = async () => {
    state.calls++;
    if (reject) throw new Error("Simulated transport failure");
    return { ok: false, message: "Server rejected the operation" };
  };
  const target = { id: "local-test", delegate_id: "CRB26-TEST01" };
  const scope = {
    previewMode: preview,
    cashTarget: target,
    onlineApprovalTarget: target,
    deleteTarget: target,
    updatingPayment: null,
    deleting: false,
    setUpdatingPayment: (value: unknown) => state.busy.push(value),
    setDeleting: (value: unknown) => state.busy.push(value),
    setNotice: (value: string) => state.notices.push(value),
    confirmCashPayment: request,
    approveVerifiedRazorpayPayment: request,
    deleteRegistration: request,
    retryRegistrationNotification: request,
    setRows: () => state.writes++,
    setNotifications: () => state.writes++,
    addAudit: () => state.writes++,
    setDataScope: () => state.writes++,
  };
  const fn = new Function(...Object.keys(scope), `${compiled}\nreturn ${name};`)(
    ...Object.values(scope),
  );
  return { fn, state };
}

for (const [name, next] of handlers) {
  test(`${name}: rejected requests release busy controls and retain records`, async () => {
    const { fn, state } = handler(name, next, false, true);
    await fn({ id: "local-notification" }, "local reason");
    assert.equal(state.calls, 1);
    assert.equal(state.writes, 0);
    assert.match(state.notices.at(-1) ?? "", /Refresh/);
    if (name !== "retryNotification")
      assert.ok(state.busy.at(-1) === null || state.busy.at(-1) === false);
  });
  test(`${name}: preview never calls a mutation`, async () => {
    const { fn, state } = handler(name, next, true, true);
    await fn({ id: "local-notification" }, "local reason");
    assert.equal(state.calls, 0);
    assert.equal(state.writes, 0);
    assert.equal(state.busy.length, 0);
    assert.match(state.notices.at(-1) ?? "", /Local preview/);
  });
  test(`${name}: server rejection remains visible without changing records`, async () => {
    const { fn, state } = handler(name, next, false, false);
    await fn({ id: "local-notification" }, "local reason");
    assert.equal(state.writes, 0);
    assert.equal(state.notices.at(-1), "Server rejected the operation");
  });
}

test("every local message mutation is guarded before the server call", () => {
  const messages = source.slice(
    source.indexOf("function AnnouncementManager("),
    source.indexOf("function RegistrationDetailDialog("),
  );
  for (const fn of ["publish", "toggle", "remove"]) {
    const begin = messages.indexOf(`async function ${fn}(`);
    const body = messages.slice(begin, messages.indexOf("\n  }", begin));
    assert.ok(body.indexOf("if (previewMode)") < body.indexOf("const result = await"));
    assert.match(body, /Website message changes are disabled/);
  }
});
