import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { run } from "../backend/mcp-tools.mjs";
import { valid } from "../backend/records.mjs";
const ctx = vm.createContext({
  document: { querySelector: () => ({}) },
  console,
});
const web = (s) => vm.runInContext(s, ctx);
web(fs.readFileSync("web/recurrence.js", "utf8"));
web(fs.readFileSync("web/app.js", "utf8").replace(/\nboot\(\);?\s*$/, ""));
let rows = [],
  etag = "0";
const store = {
  getWithMetadata: async () => ({ data: rows, etag }),
  setJSON: async (k, data, opt) => {
    assert.equal(opt.onlyIfMatch, etag);
    rows = data;
    etag = String(+etag + 1);
    return { modified: true };
  },
};
const call = (n, a) => run(store, n, a);
const list = async (date) => (await call("get_tasks", { date })).tasks;
const ref = ({ id, version }) => ({ id, version });
for (const [repeat, start, hit, miss] of [
  ["weekly", "2026-12-18", "2027-01-01", "2026-12-20"],
  ["weekdays", "2026-12-18", "2026-12-21", "2026-12-20"],
  ["every_2_weeks", "2027-03-20", "2027-04-03", "2027-03-27"],
  ["monthly", "2027-01-31", "2027-02-28", "2027-02-27"],
  ["quarterly", "2027-01-31", "2027-04-30", "2027-02-28"],
  ["yearly", "2028-02-29", "2029-02-28", "2028-03-29"],
  ["weekends", "2026-12-19", "2026-12-20", "2026-12-21"],
  ["daily", "2026-12-18", "2026-12-20", "2026-12-17"],
  ["every_2_days", "2026-12-18", "2026-12-20", "2026-12-19"],
  ["mon_wed_fri", "2026-12-18", "2026-12-21", "2026-12-20"],
  ["tue_thu", "2026-12-22", "2026-12-24", "2026-12-23"],
]) {
  rows = [];
  await call("create_task", { title: repeat, date: start, repeat, until: hit });
  ctx.t = rows[0];
  assert(valid(ctx.t) && web("valid(t)"));
  for (const [d, expect] of [
    [start, true],
    [hit, true],
    [miss, false],
    [
      new Date(Date.parse(hit) + 86400000 * 14).toISOString().slice(0, 10),
      false,
    ],
  ]) {
    ctx.d = d;
    assert.equal(web("occurs(t,d)"), expect, repeat);
    assert.equal((await list(d)).length, Number(expect), repeat);
  }
}
for (const [phrase, r] of [
  ["every 2 weeks", 8],
  ["alle 2 wochen", 8],
  ["quarterly", 9],
  ["yearly", 10],
  ["weekends", 11],
]) {
  ctx.phrase = phrase;
  assert.equal(web('parse("Gym "+phrase,"2026-12-18").r'), r);
}
rows = [];
const dates = ["2026-12-18", "2026-12-25", "2027-01-01"];
const sources = (
  await call("create_tasks", {
    tasks: dates.map((date) => ({
      date,
      title: "Matched",
      start: "12:00",
      end: "13:00",
    })),
  })
).created.map(ref);
const merge = (opts) =>
  call("consolidate_tasks", {
    sources,
    repeat: "weekly",
    until: dates.at(-1),
    apply: true,
    ...opts,
  });
assert.equal((await merge({ apply: false })).count, 3);
await assert.rejects(merge({ sources: [sources[0], sources[2]] }));
await assert.rejects(merge({ until: "2026-12-24" }));
await assert.rejects(merge({ sources: [sources[0], sources[0]] }));
assert.equal(rows.filter((t) => !t.deleted).length, 3);
await merge({});
await assert.rejects(merge({}));
for (const date of dates) assert.equal((await list(date)).length, 1);
assert.equal((await list("2027-01-08")).length, 0);
const first = (await list(dates[0]))[0];
await call("update_task", {
  ...ref(first),
  scope: "series",
  changes: { repeat: "every_2_weeks", until: "" },
});
assert.equal((await list(dates[1])).length, 0);
assert.equal((await list("2027-01-15")).length, 1);
const [second] = await list(dates[2]);
await call("update_task", {
  ...ref(second),
  scope: "single",
  changes: { title: "Detached" },
});
assert.equal((await list(dates[2]))[0].repeat, "once");
await assert.rejects(call("create_task", { title: "Bad", repeat: "daily" }));
await assert.rejects(
  call("create_task", {
    title: "Bad",
    date: dates[1],
    repeat: "daily",
    until: dates[0],
  }),
);
console.log(
  "Pass: 11 repeat patterns, web and MCP agreement, parser, series changes, end dates, exact consolidation and rejection of gaps.",
);
for (const [custom, date, count, last, miss] of [
  [{ unit: "day", interval: 3 }, "2027-03-26", 3, "2027-04-01", "2027-03-27"],
  [
    { unit: "week", interval: 2, days: ["MO", "WE"] },
    "2026-12-21",
    5,
    "2027-01-18",
    "2026-12-28",
  ],
  [
    { unit: "month", interval: 2, pattern: "last", weekday: "FR" },
    "2026-12-25",
    3,
    "2027-04-30",
    "2027-02-19",
  ],
  [
    { unit: "month", interval: 1, pattern: "fifth", weekday: "MO" },
    "2026-11-30",
    2,
    "2027-03-29",
    "2027-02-22",
  ],
  [
    { unit: "month", interval: 1, pattern: "date" },
    "2027-01-31",
    2,
    "2027-03-31",
    "2027-02-28",
  ],
  [
    { unit: "month", interval: 1, pattern: "last_day" },
    "2027-01-31",
    2,
    "2027-02-28",
    "2027-02-27",
  ],
  [{ unit: "year", interval: 1 }, "2028-02-29", 2, "2032-02-29", "2029-02-28"],
]) {
  rows = [];
  const task = { title: "Custom", date, repeat: "custom", custom, count };
  const [t] = (await call("create_tasks", { tasks: [task] })).created;
  assert.equal(t.until, last);
  ctx.t = rows[0];
  assert(web("valid(t)"));
  assert.equal((await list(last)).length, 1);
  assert.equal((await list(miss)).length, 0);
  const dates = OrbitRepeat.take(date, custom, count + 1);
  for (const d of dates) {
    ctx.d = d;
    assert.equal(web("occurs(t,d)"), d <= last);
    assert.equal((await list(d)).length, d <= last ? 1 : 0);
  }
  const end = (await list(last))[0];
  await call("update_task", {
    ...ref(end),
    scope: "single",
    changes: { title: "One change" },
  });
  assert.equal((await list(last))[0].repeat, "once");
  assert.equal((await list(date))[0].repeat, "custom");
  await assert.rejects(call("create_task", { ...task, until: last }));
  await assert.rejects(call("create_task", { ...task, count: 731 }));
  await assert.rejects(
    call("create_task", { ...task, custom: { ...custom, interval: 0 } }),
  );
}
assert.equal(
  web('parse("Gym every 3 weeks 12:00-14:00","2026-12-21").custom.interval'),
  3,
);
assert.equal(
  web('parse("Gym alle 5 Tage 12:00-14:00","2026-12-21").custom.unit'),
  "day",
);
console.log(
  "Pass: custom rule creation, count, ordinal weekdays, DST, sparse months, leap years, single exceptions, invalid rules and quick entry.",
);
