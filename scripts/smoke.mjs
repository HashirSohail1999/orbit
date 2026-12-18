import { spawn } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
const url = "http://127.0.0.1:49173";
if (fs.existsSync(".data"))
  throw Error("Use a clean disposable checkout for smoke checks.");
const start = async () => {
  const child = spawn(process.execPath, ["scripts/dev.mjs"], {
    env: { ...process.env, PORT: "49173" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("server exited");
    }),
  ]);
  return child;
};
const stop = async (child) => {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
};
let server = await start();
try {
  const key = fs.readFileSync(".data/access-key", "utf8");
  const post = (path, body, cookie = "") =>
    fetch(url + path, {
      method: "POST",
      headers: { "X-Orbit": "1", cookie },
      body: JSON.stringify(body),
    });
  assert.equal((await fetch(url + "/api/tasks")).status, 401);
  assert.equal((await fetch(url + "/.data/access-key")).status, 404);
  assert.equal((await fetch(url + "/backend/api.mjs")).status, 404);
  assert.match(await (await fetch(url + "/")).text(), /Open your planner/);
  const login = await post("/api/login", { key });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const task = {
    id: crypto.randomUUID(),
    d: "2027-12-25",
    name: "Test",
    start: 720,
    end: 900,
    r: 0,
    tag: "uni",
    alert: 10,
    p: 4,
    rev: Date.now(),
  };
  assert.equal((await post("/api/tasks", [task], cookie)).status, 200);
  await stop(server);
  await delay(100);
  server = await start();
  const reply = await fetch(url + "/api/tasks", { headers: { cookie } });
  assert.deepEqual((await reply.json()).records, [task]);
  console.log(
    "Pass: local login, denied private paths, task persistence after process restart.",
  );
} finally {
  await stop(server);
}
