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
env.ORBIT_KEY = "0".repeat(64);
assert.equal((await call("get_tasks", {}, access_token)).status, 401);
console.log(
  "Pass: OAuth consent, PKCE, replay rejection, key rotation, task writes, batch validation and free slots",
);
