import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { serve } from "../backend/mcp.mjs";
import { handle } from "../backend/api.mjs";
import fn from "../netlify/functions/mcp.mjs";
assert.equal(typeof fn, "function");
const base = "https://example.test",
  env = { ORBIT_KEY: randomBytes(32).toString("hex"), ORBIT_MCP_ORIGIN: base };
const data = new Map(),
  storage = () => ({
    async getWithMetadata(k) {
      return data.get(k);
    },
    async setJSON(k, v, options) {
      if (
        options.onlyIfNew
          ? data.has(k)
          : options.onlyIfMatch !== data.get(k)?.etag
      )
        return { modified: false };
      data.set(k, { data: v, etag: Math.random().toString() });
      return { modified: true };
    },
  });
const req = (path, body, headers = {}) =>
  serve(
    new Request(base + path, { method: body ? "POST" : "GET", body, headers }),
    storage,
    env,
  );
const call = (name, args, token) =>
  req(
    "/mcp",
    JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      id: 1,
      params: { name, arguments: args },
    }),
    token ? { authorization: "Bearer " + token } : {},
  );
assert.equal((await call("get_tasks", {})).status, 401);
assert.equal(
  (
    await req(
      "/oauth/register",
      JSON.stringify({ redirect_uris: ["https://example.org"] }),
    )
  ).status,
  400,
);
const redirect_uri = "https://chatgpt.com/connector_platform_oauth_redirect";
const { client_id } = await (
  await req(
    "/oauth/register",
    JSON.stringify({ redirect_uris: [redirect_uri] }),
  )
).json();
const code_verifier = "x".repeat(50),
  code_challenge = createHash("sha256")
    .update(code_verifier)
    .digest("base64url");
const page = await req(
  "/oauth/authorize?" +
    new URLSearchParams({
      client_id,
      redirect_uri,
      code_challenge,
      state: "test",
      response_type: "code",
      code_challenge_method: "S256",
      resource: base + "/mcp",
    }),
);
assert.equal(page.headers.get("referrer-policy"), "strict-origin");
assert.match(
  await page.clone().text(),
  /<meta name="referrer" content="strict-origin">/,
);
const ticket = (await page.text()).match(/name="ticket" value="([^"]+)"/)[1];
const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
for (const [origin, value, expected] of [
  ["null", cookie(page), "approval_origin_mismatch"],
  ["https://other.test", cookie(page), "approval_origin_mismatch"],
  [base, "", "approval_cookie_missing_or_replaced"],
]) {
  const rejected = await req(
    "/oauth/authorize",
    new URLSearchParams({ ticket }),
    { origin, cookie: value },
  );
  assert.equal(rejected.status, 403);
  assert.equal((await rejected.json()).error, expected);
}
const approve = (extra = "") =>
  req("/oauth/authorize", new URLSearchParams({ ticket }), {
    origin: base,
    cookie: cookie(page) + extra,
  });
assert.equal((await approve()).headers.has("location"), false);
const login = await handle(
  new Request(base + "/api/login", {
    method: "POST",
    headers: { "X-Orbit": "1" },
    body: JSON.stringify({ key: env.ORBIT_KEY }),
  }),
  storage,
  env.ORBIT_KEY,
);
const redirect = new URL(
  (await approve("; " + cookie(login))).headers.get("location"),
);
assert.equal(redirect.searchParams.get("iss"), base);
const exchange = (v) =>
  req(
    "/oauth/token",
    new URLSearchParams({
      client_id,
      redirect_uri,
      code_verifier: v,
      grant_type: "authorization_code",
      code: redirect.searchParams.get("code"),
    }),
  );
assert.equal((await exchange("a".repeat(50))).status, 400);
const { access_token } = await (await exchange(code_verifier)).json();
assert.ok(access_token);
assert.equal((await exchange(code_verifier)).status, 400);
const invoke = async (n, a) =>
  (await (await call(n, a, access_token)).json()).result;
const date = "2026-12-21",
  task = { title: "Gym", date, start: "12:00", end: "15:00" };
assert.equal(
  (await invoke("create_tasks", { tasks: [task, { ...task, end: "10:00" }] }))
    .isError,
  true,
);
assert.equal(data.has("planner"), false);
await invoke("create_task", task);
assert.equal(data.get("planner").data[0].end, 900);
assert.match((await invoke("get_tasks", { date })).content[0].text, /Gym/);
assert.deepEqual(
  JSON.parse((await invoke("get_free_slots", { date })).content[0].text).free,
  [
    ["08:00", "12:00"],
    ["15:00", "22:00"],
  ],
);
await invoke("create_tasks", { tasks: [{ title: "A" }, { title: "B" }] });
assert.equal(data.get("planner").data.length, 3);
const list = await (
  await req(
    "/mcp",
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  )
).json();
const notesTool = "edit_task_description";
const schema = list.result.tools.find((t) => t.name === notesTool).inputSchema;
assert.deepEqual(schema.required, ["id", "version", "scope", "action"]);
assert.deepEqual(schema.properties.action.enum, ["replace", "append", "clear"]);
assert.equal(schema.properties.text.maxLength, 10000);
for (const name of ["update_task", notesTool, "delete_task"]) {
  assert.equal(
    list.result.tools.find((t) => t.name === name).annotations.destructiveHint,
    true,
  );
  assert.equal((await call(name, {})).status, 401);
}
const execute = async (n, a) => {
  const r = await invoke(n, a);
  assert.ok(!r.isError, r.content[0].text);
  return JSON.parse(r.content[0].text);
};
const read = async (date) =>
  (await execute("get_tasks", date ? { date } : {})).tasks;
const target = ({ id, version }, scope = "single") => ({ id, version, scope });
const edit = async (t, changes, scope) =>
  (await execute("update_task", { ...target(t, scope), changes })).updated;
const remove = async (t, scope) => execute("delete_task", target(t, scope));
const [gym] = await read(date);
assert.equal(gym.alert, 0);
assert.equal(data.get("planner").data.find(t => t.id === gym.id).alert, 0);
assert.ok((await read()).every(t => t.alert === -1));
for (const changes of [
  {},
  { title: "  " },
  { date: "2026-02-30" },
  { start: "14:00" },
  { start: "14:00", end: "09:00" },
  { id: "bad" },
  { priority: 0 },
  { alert: -2 },
  { alert: 1441 },
  { alert: 1.5 },
  { clearTime: true, alert: 0 },
]) {
  assert.equal(
    (await invoke("update_task", { ...target(gym), changes })).isError,
    true,
  );
}
const moved = await edit(gym, {
  date: "2026-12-22",
  title: "Training",
  priority: 1,
  tag: "sport",
  start: "15:00",
  end: "16:30",
  done: true,
});
assert.equal(moved.id, gym.id);
assert.equal((await read(date)).length, 0);
assert.deepEqual((await read(moved.date))[0], moved);
assert.equal(moved.done, true);
assert.equal((await invoke("delete_task", target(gym))).isError, true);
const inbox = await edit(moved, { date: "" });
assert.equal(inbox.start, null);
assert.equal(inbox.alert, -1);
assert.equal(inbox.done, true);
assert.equal((await read()).length, 3);
const reopened = await edit(inbox, { done: false });
assert.equal(reopened.done, false);
await remove(reopened);
assert.equal(
  data.get("planner").data.find((t) => t.id === gym.id).deleted,
  true,
);
assert.equal((await read()).length, 2);
assert.equal((await invoke("delete_task", target(reopened))).isError, true);
const [daily] = (await execute("create_task", task)).created;
const raw = data.get("planner").data.find((t) => t.id === daily.id);
raw.r = 1;
const first = await edit((await read(date))[0], { alert: 10 }, "series");
assert.equal(first.alert, 10);
const tomorrow = "2026-12-22";
const done = await edit(first, { done: true });
assert.equal(done.id, first.id);
const detached = await edit(done, { title: "Separate" });
assert.notEqual(detached.id, first.id);
assert.equal(detached.done, true);
assert.equal((await read(date)).length, 1);
assert.equal(
  data.get("planner").data.find((t) => t.id === detached.id).alert,
  10,
);
await remove((await read(tomorrow))[0]);
assert.equal((await read(tomorrow)).length, 0);
const later = (await read("2026-12-23"))[0];
const changed = await edit(later, { title: "Daily" }, "series");
assert.equal((await read("2026-12-24"))[0].title, "Daily");
await remove(changed, "series");
assert.equal((await read("2026-12-24")).length, 0);
assert.equal((await read(date))[0].id, detached.id);
const [scheduled, silent, early] = (await execute("create_tasks", {
  tasks: [task, { ...task, alert: -1 }, { ...task, alert: 1440 }],
})).created;
assert.deepEqual([scheduled.alert, silent.alert, early.alert], [0, -1, 1440]);
const retimed = await edit(silent, { start: "10:00", end: "11:00" });
assert.equal(retimed.alert, -1);
const cleared = await edit(early, { clearTime: true });
assert.equal(cleared.alert, -1);
const restored = await edit(cleared, { start: "11:00", end: "12:00" });
assert.equal(restored.alert, 0);
assert.equal((await invoke("create_task", { title: "Untimed", alert: 5 })).isError, true);
console.log("Pass: timed defaults, reminder overrides, recurrence and rescheduling");
const notes = async (t, action, text) =>
  (await execute(notesTool, { ...target(t), action, text })).updated;
const written = await notes(restored, "replace", "Bench press\n3 × 10");
const appended = await notes(written, "append", "Increase weight next week");
assert.equal(
  appended.description,
  "Bench press\n3 × 10\nIncrease weight next week",
);
assert.deepEqual(
  (await read(date)).find((t) => t.id === restored.id),
  appended,
);
for (const args of [
  { ...target(written), action: "append", text: "Stale retry" },
  { ...target(appended), action: "replace" },
  { ...target(appended), action: "replace", text: "" },
  { ...target(appended), action: "clear", text: "Unexpected" },
  { ...target(appended), action: "append", text: "x", done: true },
  { ...target(appended), action: "append", text: "x".repeat(10000) },
]) {
  assert.equal((await invoke(notesTool, args)).isError, true);
}
assert.deepEqual(
  (await read(date)).find((t) => t.id === restored.id),
  appended,
);
const empty = await notes(appended, "clear");
assert.deepEqual(empty, { ...restored, version: empty.version });
console.log(
  "Pass: authenticated description editing, discovery, validation and stale retries",
);
const [before] = await read();
const original = data.get("planner");
data.set("planner", {
  ...original,
  get etag() {
    return Math.random().toString();
  },
});
assert.equal((await invoke("delete_task", target(before))).isError, true);
assert.equal(
  (await invoke(notesTool, { ...target(before), action: "append", text: "Test" })).isError,
  true,
);
assert.deepEqual((await read())[0], before);
console.log(
  "Pass: update, move, completion, Inbox, invalid input, stale and concurrent writes, recurring instances, series and deletion",
);
env.ORBIT_KEY = "0".repeat(64);
assert.equal((await call("get_tasks", {}, access_token)).status, 401);
console.log(
  "Pass: OAuth consent, PKCE, replay rejection, key rotation, task writes, batch validation and free slots",
);
