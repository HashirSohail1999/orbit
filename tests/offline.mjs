import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
import w from "./harness.mjs";
import { DB } from "./harness.mjs";
let code = fs
  .readFileSync("web/app.js", "utf8")
  .replace(/\nboot\(\);?\s*$/, "");
let online = false;
function device() {
  const store = new Map(),
    el = {
      close() {},
      dataset: {},
      querySelector() {
        return this;
      },
      focus() {},
    };
  let context = vm.createContext({
    console,
    crypto,
    setTimeout: () => {},
    AbortSignal,
    TextEncoder,
    document: { querySelector: () => el },
    fetch: (path, opt) => {
      if (!online) throw Error("offline");
      return w.fetch(new Request("https://local.test" + path, opt), { DB });
    },
  });
  let run = (s) => vm.runInContext(s, context);
  run(fs.readFileSync("web/recurrence.js", "utf8"));
  run(code);
  context.store = store;
  run(
    "mode=1;date=now;database={transaction:()=>({objectStore:()=>({put:x=>store.set(x.id,x)})})};refresh()",
  );
  return run;
}
const a = device(),
  b = device();
a("saveTask(parse('Study every Monday 14:00 for 2h #uni p2',now),null)");
await a("sync()");
assert.equal(a("pending.size"), 1);
assert.equal(a("Array.from(store.values())[0].dirty"), true);
online = true;
b("saveTask(parse('Gym tomorrow 8-10am',now),null)");
await b("sync()");
await a("sync()");
await b("sync()");
assert.equal(a("pending.size"), 0);
assert.equal(b("tasks.length"), 2);
assert.equal(a("tasks.length"), 2);
assert.equal(a("tasks.find(t=>t.name==='Study').end"), 960);
console.log("Pass: offline dirty flag, retry, two clients, recurring duration");
const c = device();
c(
  "mode=0;render();$('#captureInput').value='Study 14:00 for 2h #uni';$('#captureForm').onsubmit({preventDefault(){}})",
);
assert.equal(c("tasks[0].start"), 840);
assert.equal(c("tasks[0].end"), 960);
assert.equal(c("tasks[0].tag"), "uni");
c(
  "$('#captureInput').value='Gym 16:00-14:00';$('#captureForm').onsubmit({preventDefault(){}})",
);
assert.equal(c("tasks.length"), 1);
console.log("Pass: inline capture and invalid time rejection");
for (const [raw, start, end] of [
  ["gym mon from 12 to 3", 720, 900],
  ["gym mon 12 to 15 uhr", 720, 900],
  ["gym montag von 12 bis 15 Uhr", 720, 900],
  ["gym mon 9", 540, 600],
  ["gym 9 Uhr", 540, 600],
  ["gym mon 9:30 to 11:45", 570, 705],
  ["gym mon 12.30 bis 15.30 Uhr", 750, 930],
  ["gym am Montag um 9 Uhr", 540, 600],
  ["gym Mon 2 to 4pm", 840, 960],
  ["gym Mon 11am to 1pm", 660, 780],
  ["gym mon 12-3", 720, 900],
  ["gym mon from 12:00 to 15:00", 720, 900],
  ["gym mon von 12 Uhr bis 15 Uhr", 720, 900],
  ["gym Mon 14:00 for 2h", 840, 960],
  ["gym mon 23-24", 1380, 1440],
  ["gym mon 8am", 480, 540],
]) {
  const t = c("parse(" + JSON.stringify(raw) + ",now)");
  assert.deepEqual([t.name, t.start, t.end], ["gym", start, end], raw);
  if (raw.toLowerCase().includes("mon"))
    assert.equal(new Date(t.d + "T12:00").getDay(), 1);
}
for (const raw of [
  "gym 25:00",
  "gym mon from 12 to",
  "gym 15:00-14:00",
  "gym 12:88 bis 15 Uhr",
])
  assert.ok(c("taskError(parse(" + JSON.stringify(raw) + ",now))"), raw);
c("$('#captureInput').value='Gym from 12 to 3';$('#captureInput').oninput()");
assert.match(c("$('#captureNote').innerHTML"), /Overlaps Study/);
console.log(
  "Pass: English/German times, Monday, overlap detection and unfinished ranges",
);
const parseCase = (raw) => c("parse(" + JSON.stringify(raw) + ",now)");
for (const raw of [
  "gym 25 dec",
  "gym Dec 25",
  "gym 25. Dezember",
  "gym 25.12.",
  "gym 25/12",
  "gym 12/25",
  "gym on December 25th",
  "gym 25 Dez",
]) {
  const t = parseCase(raw);
  assert.equal(t.name, "gym", raw);
  assert.equal(t.d.slice(5), "12-25", raw);
}
for (const [raw, start, end, lead] of [
  ["gym 25 dec at 12", 720, 780, 0],
  ["gym 25 Dec 12 to 15 Uhr !10m", 720, 900, 10],
  ["gym Dec 25 9am for 90 min", 540, 630, 0],
  ["gym 25.12.2027 von 12 bis 15 Uhr", 720, 900, 0],
  ["gym Dec 25, 2027 at 3:30 pm !1h", 930, 990, 60],
  ["gym mon at 12", 720, 780, 0],
  ["gym tomorrow at 9 for 1h 30m", 540, 630, 0],
  ["gym next Monday at 0930 !off", 570, 630, -1],
  ["gym every Monday at 4 pm remind me 15 min before", 960, 1020, 15],
  ["gym in 3 days at noon", 720, 780, 0],
  ["gym 2027-12-25 16:00 for 1.5h", 960, 1050, 0],
  ["gym tomorrow 09:00-11:00", 540, 660, 0],
]) {
  const t = parseCase(raw);
  assert.deepEqual(
    [t.name, t.start, t.end, t.alert],
    ["gym", start, end, lead],
    raw,
  );
}
for (const raw of [
  "gym Feb 30",
  "gym 31 April",
  "gym 29 Feb 2027",
  "gym mon 14:80",
  "gym !10m",
])
  assert.ok(c("taskError(parse(" + JSON.stringify(raw) + ",now))"), raw);
assert.equal(parseCase("gym Feb 29").d.slice(5), "02-29");
assert.equal(parseCase("gym 05/06").d.slice(5), "06-05");
assert.equal(c("suggest('gym 25 de').some(x=>x.text==='dec')"), true);
assert.equal(c("suggest('gym mo').some(x=>x.text==='monday')"), true);
assert.equal(
  c(
    "parse('gym mon at 12',now).spans.map(s=>'gym mon at 12'.slice(s.start,s.end)).join('|')",
  ),
  "mon|at 12",
);
console.log(
  "Pass: calendar dates, relative dates, reminders, highlight offsets and autocomplete",
);
for (const [raw, start, end] of [
  ["gym mon from 0900 to 1100", 540, 660],
  ["gym um halb 10", 570, 630],
  ["gym at half past 3pm", 930, 990],
  ["gym tomorrow at 5 in the evening", 1020, 1080],
  ["gym mon 5pm to 7pm", 1020, 1140],
  ["gym tomorrow morning", 540, 600],
]) {
  const t = parseCase(raw);
  assert.deepEqual([t.name, t.start, t.end], ["gym", start, end], raw);
}
assert.equal(parseCase("gym every Monday, Wednesday and Friday at 8").r, 6);
assert.equal(parseCase("gym every Tue and Thu 8am").r, 7);
console.log("Pass: conversational and compact times plus common repeat groups");

const notes = "Bench press\n3 × 10\n</textarea>";
online = false;
a(
  `saveTask({...parse("Workout",now),description:${JSON.stringify(notes)}},null)`,
);
await a("sync()");
assert.equal(a("pending.size"), 1);
online = true;
await a("sync()");
await b("sync()");
assert.equal(b('tasks.find(t=>t.name==="Workout").description'), notes);
assert.match(
  b('taskSheet(tasks.find(t=>t.name==="Workout"),true)'),
  /id="description"/,
);
assert(
  !b('taskSheet(tasks.find(t=>t.name==="Workout"),true)').includes(notes),
);
assert.match(
  b('agendaRow(tasks.find(t=>t.name==="Workout"),now)'),
  /Has description/,
);
assert.match(b("grid(now,true)"), /class="chip"[^>]+edit\(/);
assert.match(b("grid(now,false)"), /class="chip"[^>]+edit\(/);
console.log("Pass: offline multiline sync, editor and calendar links");
const sheet = b('taskSheet(tasks.find(t=>t.name==="Workout"),true)');
assert.match(sheet, /id="name"[\s\S]*id="description"[\s\S]*id="properties"/);
const row = b('agendaRow(tasks.find(t=>t.name==="Workout"),now)');
assert.match(row, /class="tick"[^>]*onclick="toggle\(/);
assert.match(row, /class="info"[^>]*onclick="edit\(/);
assert.equal(row.match(/toggle\(/g).length, 1);
console.log("Pass: title and notes first, only the circle changes completion");

// A slow session request must never expose the access-key form to signed-in users.
const html = fs.readFileSync("web/index.html", "utf8");
assert.match(html, /<section id="gate" hidden>/);
assert.match(html, /id="startup" role="status"/);
for (const signedIn of [true, false]) {
  const elements = new Map();
  function field(selector) {
    if (!elements.has(selector)) elements.set(selector, { focus() {} });
    return elements.get(selector);
  }
  let finish;
  const session = new Promise((resolve) => (finish = resolve));
  const context = vm.createContext({
    document: { querySelector: field },
    location: { hostname: "local.test" },
    AbortSignal,
    fetch: () => session,
  });
  vm.runInContext(fs.readFileSync("web/recurrence.js", "utf8"), context);
  vm.runInContext(code, context);
  let opened = false;
  context.startPlanner = async () => { opened = true; };
  const booting = vm.runInContext("boot()", context);
  assert.equal(field("#gate").hidden, true);
  assert.equal(field("main").inert, true);
  assert.equal(opened, false);
  finish(Response.json({ ok: signedIn }));
  await booting;
  assert.equal(opened, signedIn);
  assert.equal(field("#gate").hidden, signedIn);
  if (!signedIn) assert.equal(field("#startup").hidden, true);
}
console.log("Pass: session check hides sign-in until authentication is required");

// A drag is relative to the selected occurrence, even if the series began
// months ago. Exercise the same records the browser queues while offline.
const drag = device();
drag(`
  const workout={id:crypto.randomUUID(), name:"Workout", description:"3 sets",
    d:"2026-03-16",start:540,end:615,r:3,until:"2026-05-04",tag:"Gym",
    alert:15,color:"aqua",p:2};
  record(workout);
  record({id:key(workout,"2026-03-23"),done:true,skip:false});
  record({id:key(workout,"2026-03-30"),done:false,skip:true});
  refresh();
  const only=movePlan(workout,"2026-03-23","2026-03-24",645,false);
  const series=movePlan(workout,"2026-04-06","2026-04-07",645,true);
`);
assert.equal(drag("records.size"), 3);
assert.equal(drag("only[0].r"), 0);
assert.equal(drag("only[0].until"), undefined);
assert.equal(
  drag("only[0].id!==workout.id && only[1].skip && only[2].done"),
  true,
);
assert.equal(drag("only[0].end"), 720);
assert.equal(drag("series[0].id===workout.id"), true);
assert.equal(drag("series[0].d"), "2026-03-17");
assert.equal(drag("series[0].until"), "2026-05-05");
assert.equal(drag("series[0].alert"), 15);
assert.equal(drag("series[0].description"), "3 sets");
assert.equal(drag("series[0].color"), "aqua");
assert.equal(drag("[...series,...only].every(x=>valid({...x,rev:1}))"), true);
drag("series.forEach(record); refresh()");
assert.equal(drag('done.has(key(workout,"2026-03-24"))'), true);
assert.equal(drag('done.has(key(workout,"2026-03-23"))'), false);
assert.equal(drag('items("2026-03-31").length'), 0);
assert.equal(drag('items("2026-04-07")[0].end'), 720);
drag(`
  const timed={...workout,id:crypto.randomUUID(),r:0,until:""};
  record(timed);
  record({id:key(timed,timed.d),done:true,skip:false});
  refresh();
  requestMove(timed,timed.d,"2026-03-17",690);
`);
assert.equal(drag('done.has(key(timed,"2026-03-17"))'), true);
assert.equal(drag("records.get(timed.id).end"), 765);
assert.equal(drag("records.get(timed.id).alert"), 15);
assert.equal(drag("movePlan(timed,timed.d,timed.d,1425,false)"), null);
drag(`
  const custom={...timed,r:12,custom:{unit:"week",days:["MO","WE"],interval:2},
    until:"2026-04-01",count:4};
  const shifted=movePlan(custom,"2026-03-18","2026-03-19",540,true)[0];
  const detached=movePlan(custom,"2026-03-18","2026-03-19",540,false)[0];
`);
assert.equal(drag("shifted.custom.days.join()"), "TU,TH");
assert.equal(drag("shifted.until"), "2026-04-02");
assert.equal(
  drag("valid(detached) && !detached.count && !detached.custom"),
  true,
);
assert.equal(drag('movePlan(custom,"2026-03-18","2026-03-23",540,true)'), null);
assert.equal(
  drag(
    'movePlan({...timed,r:2},timed.d,"2026-03-17",540,true)[0].custom.days.join()',
  ),
  "TU,WE,TH,FR,SA",
);
assert.equal(
  drag(
    'movePlan({...timed,r:5,d:"2026-01-31"},"2026-02-28","2026-02-27",540,true)[0].d',
  ),
  "2026-01-27",
);
assert.equal(
  drag(
    'movePlan({...timed,r:10,d:"2026-12-29"},"2027-12-29","2028-01-01",540,true)[0].d',
  ),
  "2027-01-01",
);
assert.equal(
  drag(
    'movePlan({...timed,start:-1,end:-1,alert:-1},timed.d,"2026-03-17",-1,false)[0].end',
  ),
  -1,
);
await drag("sync()");
assert.equal(drag("pending.size"), 0);
console.log(
  "Pass: calendar moves, completion, exceptions, custom repeats and sync",
);
