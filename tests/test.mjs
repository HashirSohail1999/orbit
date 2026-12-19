import { DB } from "./harness.mjs";
import w from "./harness.mjs";
import assert from "node:assert/strict";
const url = "https://local.test/api/tasks";
async function call(changes, origin = "https://local.test") {
  return w.fetch(
    new Request(
      url,
      changes
        ? {
            method: "POST",
            headers: { origin, "X-Orbit": "1" },
            body: JSON.stringify(changes),
          }
        : {},
    ),
    { DB },
  );
}
const t = {
  id: crypto.randomUUID(),
  d: "2026-12-18",
  start: 480,
  end: 570,
  p: 3,
  r: 6,
  name: "Gym",
  tag: "fitness",
  rev: 10,
};
assert.equal((await call([t], "https://other.test")).status, 403);
assert.equal((await call([{ ...t, end: 10 }])).status, 422);
assert.equal((await call([t])).status, 200);
await call([{ ...t, id: crypto.randomUUID() }]);
await call([{ ...t, rev: 11, name: "Spin" }]);
await call([t]);
let a = (await (await call()).json()).records;
assert.equal(a.length, 2);
assert.equal(a.find((x) => x.id === t.id).name, "Spin");
await call([{ id: t.id + "@" + t.d, rev: 12, done: true, skip: false }]);
await call([{ id: t.id, deleted: true, rev: 13 }]);
await call([t]);
a = (await (await call()).json()).records;
assert.ok(a.find((x) => x.id === t.id).deleted);
assert.ok(a.some((x) => x.done));
console.log(
  "Pass: validation, cross-origin rejection, multi-device inserts, stale updates, occurrence completion and tombstones",
);

const note = "Workout\n" + "📝".repeat(4500);
const workout = { ...t, id: crypto.randomUUID(), description: note };
for (const description of [null, 34, {}, "a".repeat(10001)])
  assert.equal((await call([{ ...workout, description }])).status, 422);
assert.equal((await call([workout])).status, 200);
const readNotes = async () =>
  (await (await call()).json()).records.find((x) => x.id === workout.id)
    .description;
assert.equal(await readNotes(), note);
await call([{ ...t, id: workout.id, rev: 11, name: "Old client" }]);
assert.equal(await readNotes(), note);
await call([{ ...workout, rev: 12, description: "" }]);
assert.equal(await readNotes(), "");
console.log(
  "Pass: long notes, validation, legacy writes and explicit clearing",
);
