import { login, DB, key, cookie } from "./harness.mjs";
import { handle } from "../backend/api.mjs";
import { exchange } from "../backend/records.mjs";
import assert from "node:assert/strict";
const url = "https://local.test/api/tasks";
const get = (c, k = key) =>
  handle(new Request(url, { headers: { cookie: c } }), () => DB, k);
assert.equal((await login("wrong")).status, 401);
assert.equal((await get("")).status, 401);
assert.equal((await get(cookie, "disabled")).status, 503);
assert.equal((await get(cookie, "b".repeat(64))).status, 401);
assert.equal((await get(cookie)).status, 200);
assert.match(
  (await login()).headers.get("set-cookie"),
  /HttpOnly; SameSite=Strict; Max-Age=\d+; Secure/,
);
await Promise.all(
  [1, 2, 3].map((n) => exchange(DB, [{ id: String(n), rev: n }])),
);
assert.equal((await exchange(DB, [])).length, 3);
console.log(
  "Pass: fail-closed auth, rotated key, cookie flags and concurrent writes.",
);
