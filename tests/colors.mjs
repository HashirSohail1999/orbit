import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { run } from "../backend/mcp-tools.mjs";
import { valid } from "../backend/records.mjs";
import { createStore } from "./harness.mjs";
const ctx = vm.createContext({ document: { querySelector: () => ({}) } });
const web = (s) => vm.runInContext(s, ctx);
web(fs.readFileSync("web/recurrence.js", "utf8"));
web(fs.readFileSync("web/app.js", "utf8").replace(/\nboot\(\);?\s*$/, ""));
for (const [name, color] of Object.entries({
  Wakeup: "gold",
  "Vitamin tablet": "aqua",
  "Wash Clothes": "peach",
  "Pay gym fees": "iris",
  "German A2.1 📍 LG 4B": "sky",
  "EXAM: Computing at Scale": "rose",
  "BackDay Light": "coral",
  "FDM Preprep": "violet",
  "AI review": "violet",
  "Call Ghar": "green",
  "Happy birthday": "pink",
  Study: "violet",
})) {
  ctx.t = { name, tag: "Google Calendar", p: 4 };
  assert.equal(web("tone(t)"), color, name);
  ctx.t.p = 1;
  assert.equal(web("tone(t)"), color);
}
assert.equal(web('tone({name:"Gym",color:"aqua"})'), "aqua");
assert.equal(
  web('tone({name:"Gym",tag:"xyz"})===tone({name:"Study",tag:"xyz"})'),
  true,
);
const blocks = web(
  "columns([{start:0,end:30},{start:20,end:40},{start:30,end:90},{start:90,end:110}])",
);
assert.equal(blocks.map((x) => x.j).join(), "0,1,0,0");
assert.equal(blocks.map((x) => x.total).join(), "2,2,2,1");
const store = createStore(),
  date = "2026-12-18";
const [created] = (
  await run(store, "create_task", {
    title: "Workout",
    date,
    repeat: "weekly",
    color: "sky",
  })
).created;
assert.equal(created.color, "sky");
const ref = ({ id, version }) => ({ id, version, scope: "series" });
const update = async (t, changes) =>
  (await run(store, "update_task", { ...ref(t), changes })).updated;
const edited = await update(created, { title: "Gym" });
assert.equal(edited.color, "sky");
const changed = await update(edited, { color: "aqua" });
assert.equal(
  (await run(store, "get_tasks", { date: "2026-12-25" })).tasks[0].color,
  "aqua",
);
assert.equal((await update(changed, { color: "auto" })).color, "auto");
const bad = { ...(await store.getWithMetadata()).data[0], color: "bad;css" };
ctx.bad = bad;
assert(!valid(bad) && !web("valid(bad)"));
await assert.rejects(
  run(store, "create_task", { title: "Gym", color: "unknown" }),
);
console.log(
  "Pass: category palette, priority independence, layout, validation, synced color and series edits.",
);
