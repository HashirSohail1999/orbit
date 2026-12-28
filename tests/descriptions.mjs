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
const get = async (date) => (await run(store, "get_tasks", date ? { date } : {})).tasks[0];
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

const notes = async ({ id, version }, scope, action, text) =>
  (
    await run(store, "edit_task_description", {
      id,
      version,
      scope,
      action,
      ...(text === undefined ? {} : { text }),
    })
  ).updated;
const [workout] = (
  await run(store, "create_task", {
    title: "Weights",
    date: "2027-03-22",
    repeat: "weekly",
    start: "06:00",
    end: "07:30",
    alert: 10,
    color: "coral",
    tag: "Gym",
    priority: 2,
  })
).created;
assert.deepEqual(await notes(workout, "single", "clear"), workout);
const base = await notes(workout, "series", "append", "Warm up\n");
const completed = await update(await get("2027-03-29"), "single", {
  done: true,
});
const updated = await notes(completed, "series", "append", description);
assert.deepEqual(updated, {
  ...completed,
  version: updated.version,
  description: "Warm up\n" + description,
});
assert.equal((await get(workout.date)).description, updated.description);
assert.deepEqual(
  await notes(updated, "single", "replace", updated.description),
  updated,
);
const exception = await notes(updated, "single", "replace", "Light session");
assert.notEqual(exception.id, base.id);
assert.deepEqual(exception, {
  ...updated,
  id: exception.id,
  version: exception.version,
  description: "Light session",
  recurring: false,
  repeat: "once",
  seriesStart: null,
});
assert.deepEqual(await get(completed.date), exception);
assert.equal((await get("2027-04-05")).description, updated.description);
const cleared = await notes(await get(workout.date), "series", "clear");
assert.equal(cleared.description, "");
assert.equal((await get("2027-04-05")).description, "");
assert.deepEqual(await get(completed.date), exception);
const [inbox] = (await run(store, "create_task", { title: "Inbox note" }))
  .created;
const full = await notes(inbox, "single", "replace", "x".repeat(10000));
await assert.rejects(notes(full, "single", "append", "y"), /exceeds/);
await assert.rejects(notes(full, "single", "replace", "x".repeat(10001)));
assert.deepEqual(await get(), full);
console.log(
  "Pass: append, replace, clear, no-op, scoped notes, Inbox and length limits",
);
