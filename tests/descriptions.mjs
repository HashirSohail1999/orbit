import assert from "node:assert/strict";
import { run } from "../backend/mcp-tools.mjs";
import { createStore } from "./harness.mjs";

const store = createStore();
const date = "2026-12-19";
const description = "Press × 10\nCardio 30 min";
const [created] = (
  await run(store, "create_task", {
    title: "Gym",
    description,
    date,
    repeat: "weekly",
  })
).created;
assert.equal(created.description, description);
const get = async (date) => (await run(store, "get_tasks", { date })).tasks[0];
const update = async ({ id, version }, scope, changes) =>
  (await run(store, "update_task", { id, version, scope, changes })).updated;
const edited = await update(created, "series", { description: "All weeks" });
assert.equal((await get("2026-12-26")).description, "All weeks");
const single = await update(edited, "single", { description });
assert.equal((await get(date)).description, description);
assert.equal((await get("2026-12-26")).description, "All weeks");
const done = await update(single, "single", { done: true });
assert.equal(done.description, description);
assert.equal((await update(done, "single", { description: "" })).done, true);
assert.equal((await get(date)).description, "");
await assert.rejects(
  run(store, "create_task", { title: "Bad", description: 5 }),
);
const { created: pair } = await run(store, "create_tasks", {
  tasks: ["2027-01-03", "2027-01-04"].map((date, i) => ({
    title: "Gym",
    date,
    description: String(i),
  })),
});
await assert.rejects(
  run(store, "consolidate_tasks", {
    sources: pair.map(({ id, version }) => ({ id, version })),
    repeat: "daily",
    until: "2027-01-04",
    apply: false,
  }),
);
console.log(
  "Pass: Orbit Planner description edits, occurrences, clearing and consolidation",
);
