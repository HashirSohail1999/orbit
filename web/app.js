const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  pad = (x) => String(x).padStart(2, "0"),
  iso = (d) =>
    d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()),
  as = (d) => new Date(d + "T12:00:00"),
  plus = (d, n) => {
    let a = as(d);
    a.setDate(a.getDate() + n);
    return iso(a);
  },
  mon = (d) => plus(d, -((as(d).getDay() + 6) % 7)),
  fmt = (d, o) => as(d).toLocaleDateString("en-GB", o),
  short = (d) => fmt(d, { day: "numeric", month: "short" }),
  clock = (t) => pad(Math.floor(t / 60)) + ":" + pad(t % 60),
  now = iso(new Date()),
  colors = ["", "#ff8c81", "#ffc471", "#bdaaff", "#8ad9f8"],
  rules = [
    "Once",
    "Daily",
    "Weekdays",
    "Weekly",
    "Every 2 days",
    "Monthly",
    "Mon Wed Fri",
    "Tue Thu",
    "Every 2 weeks",
    "Quarterly",
    "Yearly",
    "Weekends",
    "Custom…",
  ];
let mode, date, wd, wm, tasks, done;
function occurs(t, d) {
  if (t.r === 12) return OrbitRepeat.matches(t, d);
  if (!t.d || !d) return t.d === d;
  if (d < t.d || (t.until && d > t.until)) return false;
  let w = as(d).getDay(),
    delta = Math.round((as(d) - as(t.d)) / 86400000);
  const monthsApart =
    (+d.slice(0, 4) - +t.d.slice(0, 4)) * 12 +
    +d.slice(5, 7) -
    +t.d.slice(5, 7);
  const anniversary =
    as(d).getDate() ===
    Math.min(
      as(t.d).getDate(),
      new Date(as(d).getFullYear(), as(d).getMonth() + 1, 0).getDate(),
    );
  return [
    d === t.d,
    true,
    w > 0 && w < 6,
    delta % 7 === 0,
    delta % 2 === 0,
    as(d).getDate() ===
      Math.min(
        as(t.d).getDate(),
        new Date(as(d).getFullYear(), as(d).getMonth() + 1, 0).getDate(),
      ),
    [1, 3, 5].includes(w),
    [2, 4].includes(w),
    delta % 14 === 0,
    anniversary && monthsApart % 3 === 0,
    anniversary && monthsApart % 12 === 0,
    w === 6 || w === 0,
  ][t.r];
}
const items = (d) =>
    tasks
      .filter((t) => occurs(t, d) && !records.get(key(t, d))?.skip)
      .sort((a, b) => a.start - b.start),
  key = (t, d) => t.id + "@" + d,
  col = (t, d) => (done.has(key(t, d)) ? "#899094" : palette[tone(t)][0]);
function move(w, n) {
  let d = w ? wd : date,
    m = w ? wm : mode == 2;
  if (m) {
    let a = as(d);
    a.setDate(1);
    a.setMonth(a.getMonth() + n);
    d = iso(a);
  } else d = plus(d, n * (w || mode == 1 ? 7 : 1));
  if (w) wd = d;
  else date = d;
  render();
}
const inWindow = (query) =>
  typeof matchMedia === "function" && matchMedia(query).matches;
let pinned = true,
  overlay = false;
function agendaVisible() {
  return (
    inWindow("(max-width:760px)") ||
    (inWindow("(max-width:1179px)") ? overlay : pinned)
  );
}
function flipAgenda() {
  if (inWindow("(max-width:1179px)")) overlay = !overlay;
  else pinned = !pinned;
  render();
}
function selectDay(d, w) {
  date = d;
  if (w) mode = wm ? 2 : 1;
  if (!inWindow("(max-width:760px)")) {
    if (inWindow("(max-width:1179px)")) overlay = true;
    else pinned = true;
  }
  render();
  $("#agenda").scrollTop = 0;
}
function currentDay() {
  date = now;
  if (mode === 3) mode = 1;
  render();
}
const lineIcon = (path) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
function toolbar(title, calendar = true) {
  return `<div class="datebar"><button class="range" onclick="chooseDate()">${title}${lineIcon("m7 10 5 5 5-5")}</button><div class="pager"><button aria-label="Previous" onclick="move(false,-1)">${lineIcon("m14 6-6 6 6 6")}</button><button onclick="currentDay()">Today</button><button aria-label="Next" onclick="move(false,1)">${lineIcon("m10 6 6 6-6 6")}</button></div>${calendar ? '<button class="drawer" aria-label="Toggle agenda" aria-pressed="' + agendaVisible() + '" onclick="flipAgenda()">' + lineIcon("M3 5h18v14H3z M15 5v14") + "Agenda</button>" : ""}</div>`;
}
if (typeof matchMedia === "function") {
  for (const query of ["(max-width:1179px)", "(max-width:760px)"])
    matchMedia(query).addEventListener?.("change", () => {
      overlay = false;
      if (tasks && !widgetAdd) render();
    });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay && !modal.open) {
      overlay = false;
      render();
    }
  });
}
const palette = {
  sky: [
    "#82bdff",
    "Classes",
    "class|lecture|seminar|university|uni|vorlesung|lab|mathematical methods|german a|zhg|computing at scale|data mining|languages of artificial|continuous optimization",
  ],
  violet: [
    "#c19aff",
    "Study",
    "preprep|prep|study|homework|h\\.?w\\b|exercise|review|catchup|notes|revision|lernen|hausaufgabe|assignment",
  ],
  coral: [
    "#ff897b",
    "Training",
    "gym|workout|fitness|dead\\s*lift|back\\s*day|chest day|arm day|leg day|cardio|training|running|sport|cycling",
  ],
  gold: [
    "#ffd071",
    "Routine",
    "wake\\s*up|alarm|morning|aufstehen|breakfast|sleep",
  ],
  aqua: [
    "#58ddcf",
    "Health",
    "vitamin|asphagol|psyllium|tablet|medicine|doctor|health|arzt|supplement",
  ],
  peach: [
    "#ffa86f",
    "Home",
    "wash|laundry|clean|supplies|lidl|shop|grocer|chores|clothes|wäsche|einkauf|home\\b",
  ],
  green: [
    "#8ce3a2",
    "Personal",
    "call|family|friends|ghar|personal|anrufen|meeting|meetup",
  ],
  rose: [
    "#ff90b7",
    "Deadlines",
    "exam|test \\d|quiz|deadline|paper|klausur|prüfung|submission|register|abgabe",
  ],
  iris: [
    "#999fff",
    "Bills",
    "pay\\b|fees|tax|invoice|rent|payment|rechnung|anmudling|anmeldung|bills",
  ],
  pink: [
    "#ef9bee",
    "Celebrations",
    "birthday|bday|geburtstag|anniversary|party",
  ],
  slate: ["#a8b8ce", "Other", ""],
};
const tones = Object.keys(palette),
  rank = [
    "iris",
    "pink",
    "rose",
    "violet",
    "coral",
    "gold",
    "aqua",
    "peach",
    "green",
    "sky",
  ];
function autoTone(t) {
  const tag = (t.tag || "").toLowerCase().trim();
  const match = (s) =>
    rank.find((k) =>
      new RegExp("(^|[^a-z])(?:" + palette[k][2] + ")", "i").test(s),
    );
  if (tag && !["google calendar", "google tasks"].includes(tag)) {
    const known = match(tag);
    if (known) return known;
    let h = 0;
    for (let i = 0; i < tag.length; i++)
      h = (Math.imul(h, 31) + tag.charCodeAt(i)) | 0;
    return tones[(h >>> 0) % 10];
  }
  return match(t.name) || "slate";
}
function tone(t) {
  return tones.includes(t.color) ? t.color : autoTone(t);
}
let finish = "soft";
try {
  finish =
    localStorage.getItem("orbit-appearance") === "vivid" ? "vivid" : "soft";
} catch {}
function appearance() {
  popup(
    '<h2>Calendar colors</h2><p>Choose the contrast on this device. Task colors sync across your devices.</p><div class="looks">' +
      ["soft", "vivid"]
        .map(
          (k) =>
            '<button class="' +
            k +
            '" aria-pressed="' +
            (k === finish) +
            '" onclick="setFinish(\'' +
            k +
            '\')"><i style="--ink:#82bdff">Lecture</i><i style="--ink:#c19aff">Study</i>' +
            (k === "soft" ? "Soft" : "Vivid") +
            "</button>",
        )
        .join("") +
      '</div><h3>Automatic colors</h3><div class="keyList">' +
      tones
        .map(
          (k) =>
            '<span style="--ink:' +
            palette[k][0] +
            '">' +
            palette[k][1] +
            "</span>",
        )
        .join("") +
      '</div><p>Matching categories come first. Other tags get a consistent color. Imported tasks use title keywords. Pick a color in Details to override it.</p><button class="primary" onclick="modal.close()">Done</button>',
  );
}
function setFinish(k) {
  finish = k;
  try {
    localStorage.setItem("orbit-appearance", k);
  } catch {}
  render();
  appearance();
}
function swatches(t) {
  return (
    '<fieldset class="swatches"><legend>Task color</legend>' +
    ["auto", ...tones]
      .map(
        (k) =>
          '<label title="' +
          (k === "auto" ? "Automatic" : k) +
          '"><input type="radio" name="shade" value="' +
          k +
          '" ' +
          ((t.color || "auto") === k ? "checked" : "") +
          ' aria-label="' +
          k +
          '"><i style="--ink:' +
          (palette[k]?.[0] || "transparent") +
          '">' +
          (k === "auto" ? "Auto" : "") +
          "</i></label>",
      )
      .join("") +
    "</fieldset>"
  );
}
function parts(t) {
  return t.name.split(/\s*📍\s*/);
}
function agendaRow(t, d) {
  const i = tasks.indexOf(t),
    yes = done.has(key(t, d)),
    [title, room] = parts(t),
    when =
      t.start < 0
        ? d
          ? "All day"
          : "Inbox"
        : clock(t.start) + " – " + clock(t.end);
  const info = [
    when,
    room,
    t.tag && !/^google (tasks|calendar)$/i.test(t.tag) ? "#" + t.tag : "",
  ].filter(Boolean);
  const repeat = t.r === 12 ? OrbitRepeat.label(t.custom) : rules[t.r];
  return `<div class="row ${yes ? "finished" : ""}" style="--ink:${col(t, d)}"><button class="tick" aria-label="Toggle completion of ${esc(title)}" aria-pressed="${yes}" onclick="toggle(${i},'${d}')"><i>${yes ? "✓" : ""}</i></button><button class="info" onclick="edit(${i},true,'${d}')" title="${esc(t.name)}"><strong>${esc(title)}</strong><span>${info.map(esc).join(" · ")}</span></button><div class="marks">${t.description?.trim() ? '<span aria-label="Has description">' + lineIcon("M3 5h18M3 10h18M3 15h13M3 20h8") + "</span>" : ""}${t.p < 4 ? '<em style="color:' + colors[t.p] + '">P' + t.p + "</em>" : ""}${t.r ? '<span title="' + esc(repeat + (t.until ? " through " + t.until : "")) + '" aria-label="' + esc(repeat) + '">' + lineIcon("M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3") + "</span>" : ""}</div></div>`;
}
// Assign stable columns to each connected group of overlapping time intervals.
function columns(list, minMinutes = 0) {
  const result = [];
  let end = -1,
    lanes = [],
    group = [];
  function flush() {
    for (const item of group) item.total = lanes.length;
    lanes = [];
    group = [];
  }
  for (const t of list) {
    if (t.start < 0) continue;
    if (t.start >= end) flush();
    let j = lanes.findIndex((x) => x <= t.start);
    if (j < 0) j = lanes.length;
    lanes[j] = Math.max(t.end, t.start + minMinutes);
    end = Math.max(lanes[j], end);
    let item = { t, j };
    group.push(item);
    result.push(item);
  }
  flush();
  return result;
}
function grid(d, m) {
  const a = mon(m ? d.slice(0, 8) + "01" : d),
    days = Array.from({ length: m ? 42 : 7 }, (_, i) => plus(a, i)),
    lists = days.map(items);
  // Allow a single legible line for short events without covering adjacent labels.
  const minMinutes = !m && inWindow("(max-width:760px)") ? 30 : 0;
  const all = lists.flat(),
    timed = all.filter((t) => t.start >= 0),
    lo = Math.min(7, ...timed.map((t) => Math.floor(t.start / 60))),
    hi = Math.max(
      21,
      ...timed.map((t) =>
        Math.ceil(Math.max(t.end, t.start + minMinutes) / 60),
      ),
    );
  const pos = (x) => (100 * (x / 60 - lo)) / (hi - lo),
    head = m
      ? fmt(d, { month: "long", year: "numeric" })
      : a.slice(0, 7) === days[6].slice(0, 7)
        ? as(a).getDate() +
          " – " +
          as(days[6]).getDate() +
          " " +
          fmt(a, { month: "long", year: "numeric" })
        : short(a) + " – " + short(days[6]) + " " + days[6].slice(0, 4);
  let s = toolbar(head);
  const dayClass = (day) =>
    (day === now ? " today" : "") + (day === d ? " selected" : "");
  const pick = (day) => `data-date="${day}" onclick="selectDay('${day}',false)"`;
  const chip = (t, day) =>
    `<button class="chip" data-move="${t.id}" style="--ink:${col(t, day)}" title="${esc(t.name)}" onclick="event.stopPropagation();date='${day}';render();edit(${tasks.indexOf(t)},true,date)">${esc(parts(t)[0])}</button>`;
  const anyAll = all.some((t) => t.start < 0);
  s +=
    '<div class="grid ' +
    (m ? "month" : "week") +
    '" data-lo="' +
    lo +
    '" style="--n:' +
    (hi - lo) +
    '">' +
    (m ? "" : '<i class="corner"></i>');
  for (const [i, day] of days.slice(0, 7).entries()) {
    const name = fmt(day, { weekday: "short" });
    if (m) {
      s += '<div class="weekday">' + name + "</div>";
      continue;
    }
    s += `<button class="day${dayClass(day)}" ${pick(day)}>${name}<b>${as(day).getDate()}</b></button>`;
  }
  if (!m) {
    if (anyAll)
      s +=
        '<div class="alabel">All day</div>' +
        days
          .map(
            (day, i) =>
              `<div class="allday" ${pick(day)}>` +
              lists[i]
                .filter((t) => t.start < 0)
                .map((t) => chip(t, day))
                .join("") +
              "</div>",
          )
          .join("");
    s += "<div class=hours>";
    for (let h = lo; h < hi; h++)
      s += '<span style="top:' + pos(h * 60) + '%">' + pad(h) + ":00</span>";
    s += "</div>";
  }
  for (const [i, day] of days.entries()) {
    const list = lists[i],
      cls = dayClass(day);
    if (m) {
      const sorted = [...list].sort((a, b) => a.p - b.p || a.start - b.start);
      s += `<div class="day cell${cls}${day.slice(0, 7) !== d.slice(0, 7) ? " off" : ""}" ${pick(day)}><button class="pickDay" aria-label="${day}, ${list.length} tasks"><b>${as(day).getDate()}</b></button>${sorted
        .slice(0, 3)
        .map((t) => chip(t, day))
        .join(
          "",
        )}${list.length > 3 ? "<small>+" + (list.length - 3) + " more</small>" : ""}</div>`;
      continue;
    }
    s += `<div class="lane${cls}" ${pick(day)}>`;
    const blocks = columns(list, minMinutes);
    for (const { t, j, total } of blocks) {
      const height = pos(t.end) - pos(t.start),
        w = 100 / total,
        dur = t.end - t.start,
        [title, room] = parts(t);
      const time = clock(t.start) + " – " + clock(t.end);
      const next = blocks.find(
        (b) =>
          b.t.start >= t.end &&
          b.j / b.total < (j + 1) / total &&
          (b.j + 1) / b.total > j / total,
      );
      const limit = next
        ? pos(next.t.start) - pos(t.start)
        : 100 - pos(t.start);
      s += `<button class="block ${dur < 40 ? "brief" : dur < 75 ? "shortBlock" : ""} ${done.has(key(t, day)) ? "finished" : ""}" data-move="${t.id}" title="${esc(t.name)} · ${time}" aria-label="${esc(t.name)} ${time}" onclick="event.stopPropagation();date='${day}';render();edit(${tasks.indexOf(t)},true,date)" style="--ink:${col(t, day)};top:${pos(t.start)}%;--compact:min(${limit}%,max(17px,${height}%));height:min(${limit}%,max(24px,${height}%));width:calc(${w}% - 5px);left:calc(${j * w}% + 2.5px)"><strong>${esc(title)}</strong>${dur >= 40 ? "<time>" + time + "</time>" : ""}${room ? "<small>" + esc(room) + "</small>" : ""}</button>`;
    }
    if (day === now) {
      const n = new Date(),
        y = pos(n.getHours() * 60 + n.getMinutes());
      if (y >= 0 && y <= 100)
        s += '<i class="needle" style="top:' + y + '%"></i>';
    }
    s += "</div>";
  }
  return s + "</div>";
}
// Plan the whole change before writing anything. A move is relative to the
// occurrence under the pointer, which can be years after the series start.
function movePlan(t, from, to, start, series) {
  const offset = (Date.parse(to) - Date.parse(from)) / 86400000;
  const next = { ...t, start, end: start + (t.end - t.start) };
  const flags = new Map();
  const flag = (id, done, skip) => flags.set(id, { id, done, skip });
  if (t.r && !series) {
    next.id = crypto.randomUUID();
    next.r = 0;
    next.d = to;
    delete next.until;
    delete next.count;
    delete next.custom;
    flag(key(t, from), false, true);
    if (done.has(key(t, from))) flag(key(next, to), true, false);
  } else if (offset) {
    let shift = (d) => plus(d, offset);
    const codes = OrbitRepeat.codes;
    const patterns = {
      2: codes.slice(0, 5),
      6: ["MO", "WE", "FR"],
      7: ["TU", "TH"],
      11: ["SA", "SU"],
    };
    const days = patterns[t.r] || t.custom?.days;
    if (days && offset % 7) {
      // A multi-week rule can only contain one group of active weekdays.
      const interval = t.custom?.interval || 1;
      const indices = days.map((code) => codes.indexOf(code) + offset);
      if (
        interval > 1 &&
        new Set(indices.map((i) => Math.floor(i / 7))).size > 1
      )
        return null;
      next.r = 12;
      next.custom = {
        unit: "week",
        interval,
        days: indices.map((i) => codes[((i % 7) + 7) % 7]),
      };
    }
    const monthly =
      [5, 9, 10].includes(t.r) || ["month", "year"].includes(t.custom?.unit);
    if (monthly) {
      // Moving February's occurrence must not introduce drift in longer months.
      const monthIndex = (d) =>
        Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
      const delta = monthIndex(to) - monthIndex(from);
      const n = as(to).getDate();
      if (t.custom?.pattern && t.custom.pattern !== "date") {
        const last = plus(to, 1).slice(8) === "01";
        if (t.custom.pattern === "last_day") {
          next.custom = { ...t.custom, pattern: last ? "last_day" : "date" };
        } else {
          const pattern =
            t.custom.pattern === "last" &&
            plus(to, 7).slice(0, 7) !== to.slice(0, 7)
              ? "last"
              : OrbitRepeat.patterns[2 + Math.floor((n - 1) / 7)];
          next.custom = {
            ...t.custom,
            pattern,
            weekday: codes[(as(to).getDay() + 6) % 7],
          };
        }
      }
      shift = (d) => {
        const first = as(d);
        first.setMonth(first.getMonth() + delta, 1);
        const end = new Date(
          first.getFullYear(),
          first.getMonth() + 1,
          0,
        ).getDate();
        if (next.custom?.pattern && next.custom.pattern !== "date") {
          const match = OrbitRepeat.take(iso(first), next.custom, 1)[0];
          return match && match.slice(0, 7) === iso(first).slice(0, 7)
            ? match
            : null;
        }
        if (next.custom && n > end) return null;
        return plus(iso(first), Math.min(n, end) - 1);
      };
      // An anchor on the 31st needs a month that actually has a 31st.
      let anchor = t.d;
      next.d = shift(anchor);
      const step =
        { 5: 1, 9: 3, 10: 12 }[t.r] ??
        t.custom.interval * (t.custom.unit === "year" ? 12 : 1);
      const byDate = !next.custom?.pattern || next.custom.pattern === "date";
      while (
        monthIndex(anchor) < monthIndex(from) &&
        (!next.d || (byDate && as(next.d).getDate() !== n))
      ) {
        const a = as(anchor);
        a.setMonth(a.getMonth() + step, 1);
        anchor = iso(a);
        next.d = shift(anchor);
      }
    } else {
      next.d = shift(t.d);
      // Older weekday presets may start before their first matching day.
      if (days && next.r === 12)
        next.d = OrbitRepeat.take(next.d, next.custom, 1)[0];
    }
    if (!next.d) return null;
    if (next.count) next.until = OrbitRepeat.countEnd(next);
    else if (next.until) next.until = plus(next.until, offset);
    if (!valid(next) || !occurs(next, to)) return null;

    // Clear old keys first, then transfer completion and skips. The ranges
    // can overlap, e.g. moving a daily series one day ahead.
    const states = [];
    for (const f of records.values()) {
      if (!f.id.startsWith(t.id + "@")) continue;
      const old = f.id.slice(t.id.length + 1);
      if (occurs(t, old)) {
        if (f.done || f.skip) {
          const dest = shift(old);
          if (!dest || !occurs(next, dest)) return null;
          states.push([key(next, dest), f.done, f.skip]);
          flag(f.id, false, false);
        }
      } else if ((f.done || f.skip) && occurs(next, old))
        flag(f.id, false, false);
    }
    if (new Set(states.map(([id]) => id)).size !== states.length) return null;
    for (const state of states) flag(...state);
  }
  return valid(next) ? [next, ...flags.values()] : null;
}

function requestMove(t, from, to, start) {
  if (from === to && start === t.start) return;
  const one = movePlan(t, from, to, start, false);
  const all = t.r ? movePlan(t, from, to, start, true) : null;
  const states = () =>
    Array.from(records.values()).filter((row) => row.id.startsWith(t.id + "@"));
  const original = states();
  function apply(plan) {
    if (!plan) return;
    const changed =
      states().length !== original.length ||
      original.some((row) => records.get(row.id) !== row);
    if (changed || records.get(t.id) !== t || records.get(key(t, from))?.skip) {
      modal.close();
      refresh();
      message.textContent =
        "The task changed during the move. Please drag it again.";
      return;
    }
    recordBatch(plan);
    date = to;
    modal.close();
    refresh();
  }
  if (!t.r) return apply(one);
  const label =
    all && (all[0].custom ? OrbitRepeat.label(all[0].custom) : rules[all[0].r]);
  popup(`<section class="moveSheet">
    <h2>Move recurring task?</h2>
    <strong>${esc(parts(t)[0])}</strong>
    <p>${moveLabel(from, t.start, t)} → ${moveLabel(to, start, t)}</p>
    <button id="moveOne" autofocus>This occurrence only<small>Keep the rest of the schedule as it is</small></button>
    <button id="moveSeries" ${all ? "" : "disabled"}>Entire series<small>${all ? esc(label) + " · including past dates" : "This move doesn’t fit the repeat rule. Edit the series in task details."}</small></button>
    <button onclick="modal.close()">Cancel</button>
  </section>`);
  $("#moveOne").onclick = () => apply(one);
  $("#moveSeries").onclick = () => apply(all);
}
function moveLabel(d, start, t) {
  const day = fmt(d, { weekday: "short", day: "numeric", month: "short" });
  return (
    day +
    (start < 0
      ? ""
      : " · " + clock(start) + "–" + clock(start + t.end - t.start))
  );
}
// Mouse users drag immediately. Touch users hold first so a swipe still scrolls.
function enableCalendarDrag() {
  let drag;
  const area = $("#area");
  if (area.dataset.dragReady) return;
  area.dataset.dragReady = "true";
  const hint = document.createElement("div");
  hint.className = "moveHint";
  const outline = document.createElement("div");
  outline.className = "moveOutline";
  function begin(e, point, touch) {
    const source = e.target.closest(".grid [data-move]");
    if (drag || !source || modal.open) return;
    const t = records.get(source.dataset.move);
    const parent = source.parentElement;
    if (!t || t.deleted) return;
    drag = {
      source,
      t,
      from: parent.dataset.date,
      grid: source.closest(".grid"),
      x: point.clientX,
      y: point.clientY,
      touch,
      pointer: point.pointerId,
      offset: point.clientY - source.getBoundingClientRect().top,
    };
    if (touch) drag.timer = setTimeout(activate, 340);
  }
  function activate() {
    if (!drag?.source.isConnected) return finish(false);
    drag.active = true;
    drag.source.classList.add("moving");
    document.body.classList.add("draggingTask");
    document.body.append(outline, hint);
    preview();
  }
  function preview() {
    const { x, y, t, grid, offset } = drag;
    const cell = document.elementFromPoint(x, y)?.closest("[data-date]");
    const target = cell && grid.contains(cell) ? cell : null;
    drag.drop = null;
    outline.hidden = hint.hidden = !target;
    if (!target) return;
    const box = target.getBoundingClientRect();
    let top = box.top,
      height = box.height,
      start = t.start;
    if (target.classList.contains("lane") && start >= 0) {
      const lo = Number(grid.dataset.lo) * 60;
      const span = Number(grid.style.getPropertyValue("--n")) * 60;
      const duration = t.end - t.start;
      const raw = lo + ((y - offset - box.top) * span) / box.height;
      // Preserve odd start minutes on a horizontal move.
      const snapped =
        Math.abs(raw - t.start) < 7.5 ? t.start : Math.round(raw / 15) * 15;
      start = Math.max(
        lo,
        Math.min(snapped, lo + span - duration, 1440 - duration),
      );
      top = box.top + ((start - lo) * box.height) / span;
      height = Math.max(12, (duration * box.height) / span);
    } else if (target.classList.contains("lane")) {
      const allDay = grid.querySelector(
        '.allday[data-date="' + target.dataset.date + '"]',
      );
      if (allDay) {
        const rect = allDay.getBoundingClientRect();
        top = rect.top;
        height = rect.height;
      }
    }
    const to = target.dataset.date;
    drag.drop = { to, start };
    Object.assign(outline.style, {
      top: top + "px",
      height: height + "px",
      left: box.left + "px",
      width: box.width + "px",
    });
    hint.textContent = moveLabel(to, start, t);
    hint.style.left =
      Math.max(
        5,
        Math.min(x - hint.offsetWidth / 2, innerWidth - hint.offsetWidth - 5),
      ) + "px";
    hint.style.top = (y < 80 ? y + 24 : y - (drag.touch ? 74 : 49)) + "px";
  }
  function scroll() {
    if (!drag?.active) return;
    const scroller = inWindow("(max-width:760px)") ? area : drag.grid;
    const box = scroller.getBoundingClientRect();
    const { x, y } = drag;
    if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) {
      const old = scroller.scrollTop;
      const edge = drag.grid.querySelector(".corner")?.offsetHeight || 0;
      if (y < box.top + edge + 24) scroller.scrollTop -= 8;
      else if (y > box.bottom - 36) scroller.scrollTop += 8;
      if (scroller.scrollTop !== old) preview();
    }
    drag.frame = requestAnimationFrame(scroll);
  }
  function track(point) {
    if (!drag.source.isConnected) return finish(false);
    if (!drag.active) {
      if (Math.hypot(point.clientX - drag.x, point.clientY - drag.y) < 6)
        return;
      if (drag.touch) return finish(false);
      activate();
    }
    drag.x = point.clientX;
    drag.y = point.clientY;
    preview();
    if (!drag.frame) drag.frame = requestAnimationFrame(scroll);
  }
  function finish(save) {
    if (!drag) return;
    const { timer, frame, source, t, from, active, drop } = drag;
    drag = null;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (!active) return;
    source.classList.remove("moving");
    document.body.classList.remove("draggingTask");
    hint.remove();
    outline.remove();
    // Even after Escape the eventual release can dispatch a click.
    suppressClick = true;
    if (save && source.isConnected && drop)
      requestMove(t, from, drop.to, drop.start);
  }
  let suppressClick = false;
  document.addEventListener(
    "pointerdown",
    () => {
      suppressClick = false;
    },
    true,
  );
  area.addEventListener(
    "click",
    (e) => {
      if (!suppressClick || !e.detail) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      suppressClick = false;
    },
    true,
  );
  area.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" && e.button === 0 && e.isPrimary)
      begin(e, e, false);
  });
  window.addEventListener("pointermove", (e) => {
    if (drag && !drag.touch && e.pointerId === drag.pointer) {
      if (!(e.buttons & 1)) return finish(false);
      track(e);
    }
  });
  window.addEventListener("pointerup", (e) => {
    if (drag && !drag.touch && e.pointerId === drag.pointer) {
      if (drag.active) track(e);
      finish(true);
    }
  });
  window.addEventListener("pointercancel", (e) => {
    if (drag && !drag.touch && e.pointerId === drag.pointer) finish(false);
  });
  area.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 1) return finish(false);
      begin(e, e.touches[0], true);
    },
    { passive: true },
  );
  area.addEventListener(
    "touchmove",
    (e) => {
      if (!drag?.touch) return;
      if (drag.active && e.cancelable) e.preventDefault();
      track(e.touches[0]);
    },
    { passive: false },
  );
  area.addEventListener(
    "touchend",
    (e) => {
      if (!drag?.touch) return;
      if (drag.active && e.cancelable) e.preventDefault();
      finish(true);
    },
    { passive: false },
  );
  area.addEventListener("touchcancel", () => finish(false));
  area.addEventListener("contextmenu", (e) => {
    if (drag?.touch) e.preventDefault();
  });
  window.addEventListener("blur", () => finish(false));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drag) finish(false);
  });
}

const drafts = new Map();
function render() {
  $("#area").className =
    finish + ((mode === 1 || mode === 2) && agendaVisible() ? " expanded" : "");
  const lastScroll = $(".grid")?.scrollTop || 0;
  const oldAgenda = $("#agenda");
  const keepScroll =
    oldAgenda?.dataset?.selected === date + "-" + mode
      ? oldAgenda.scrollTop
      : 0;
  const previous = $("#captureInput"),
    retain =
      previous &&
      document.activeElement === previous &&
      previous.dataset?.day === (mode === 3 ? "" : date),
    caret = retain && previous.selectionStart;
  $("nav").innerHTML = ["Day", "Week", "Month", "Inbox"]
    .map(
      (n, i) =>
        '<button aria-pressed="' +
        (i === mode) +
        '" class="' +
        (i === mode ? "active" : "") +
        '" onclick="overlay=false;mode=' +
        i +
        ';render()">' +
        n +
        "</button>",
    )
    .join("");
  let d = mode === 3 ? "" : date,
    list = items(d),
    open = list.filter((t) => !done.has(key(t, d))),
    mins = open.reduce((n, t) => n + t.end - t.start, 0);
  const calendar = mode === 1 || mode === 2,
    finished = list.length - open.length;
  const duration = [
    mins >= 60 ? Math.floor(mins / 60) + "h" : "",
    mins % 60 ? (mins % 60) + "m" : "",
  ]
    .filter(Boolean)
    .join(" ");
  let s = calendar
    ? '<div id="schedule">' +
      grid(d, mode === 2) +
      '</div><button class="veil" aria-label="Dismiss agenda" onclick="flipAgenda()"></button><div id="agenda">'
    : '<div id="agenda" class="wide">' +
      (mode === 0
        ? toolbar(fmt(d, { month: "long", year: "numeric" }), false)
        : "");
  const heading = d
    ? fmt(d, { weekday: "long", day: "numeric", month: "short" })
    : "Inbox";
  s += `<div class="agendaHead"><div><h2>${heading}</h2><small>${list.length ? finished + " of " + list.length + " done" + (duration ? " · " + duration + " left" : "") : "Nothing scheduled"}</small></div>${calendar ? '<button aria-label="Close agenda" class="closePane" onclick="flipAgenda()">' + lineIcon("M6 6l12 12M6 18 18 6") + "</button>" : ""}</div>`;
  if (list.length)
    s +=
      '<div class="progress"><div style="width:' +
      (100 * finished) / list.length +
      '%"></div></div>';
  for (const t of list) s += agendaRow(t, d);
  $("#area").innerHTML =
    s +
    '<form class="capture" id="captureForm"><input aria-label="Add a task" id="captureInput" enterkeyhint="done" autocomplete="off" maxlength="500" placeholder="' +
    (d ? "Add a task…" : "Add to Inbox") +
    '" aria-describedby="captureNote"><button type="submit" disabled>Add</button></form><div id="captureNote" role="status"></div></div>';
  if ($(".grid")) $(".grid").scrollTop = lastScroll;
  if ($("#agenda")?.dataset) {
    $("#agenda").dataset.selected = date + "-" + mode;
    $("#agenda").scrollTop = keepScroll;
  }
  const field = $("#captureInput"),
    form = $("#captureForm"),
    note = $("#captureNote");
  field.dataset.day = d;
  field.value = drafts.get(d) || "";
  function update() {
    const raw = field.value.trim(),
      a = parse(raw, d),
      error = taskError(a);
    if (raw) drafts.set(d, field.value);
    else drafts.delete(d);
    form.querySelector("button").disabled = !raw;
    note.className = error ? "invalid" : "";
    showPlan(note, a, raw);
    return error ? null : a;
  }
  field.oninput = () => {
    update();
    if (note.innerHTML && note.scrollIntoView)
      note.scrollIntoView({ block: "nearest" });
  };
  update();
  decorate(field, () => parse(field.value, d));
  form.onclick = (e) => {
    if (e.target === form) field.focus();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const a = update();
    if (!a) {
      field.focus();
      return;
    }
    drafts.delete(d);
    saveTask(a, null);
    $("#captureInput").focus();
  };
  if (retain) {
    field.focus({ preventScroll: true });
    field.setSelectionRange(caret, caret);
  }
}
const modal = $("#modal");
function popup(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
function chooseDate() {
  popup(
    '<h2>Go to date</h2><input type=date value="' +
      date +
      '" onchange="if(this.value){date=this.value;render();modal.close()}"><button onclick="modal.close()">Close</button>',
  );
}
function taskError(a) {
  if (a.problem) return a.problem;
  if (
    a.until &&
    (!a.r ||
      !day(a.until) ||
      a.until < a.d ||
      !Array.from({ length: 7 }, (_, i) => plus(a.d, i)).some((d) =>
        occurs(a, d),
      ))
  )
    return "Choose an end date that includes at least one occurrence.";
  if (a.incomplete) return "Enter an end time.";
  if (
    !a.name ||
    (!a.d && (a.start >= 0 || a.r)) ||
    (a.d && (!isFinite(as(a.d)) || iso(as(a.d)) !== a.d)) ||
    (a.start >= 0 && (a.end <= a.start || a.end > 1440)) ||
    (a.start < 0 && a.end >= 0)
  )
    return "Check title, date and time range.";
  if (
    a.name.length > 500 ||
    a.tag.length > 80 ||
    (a.d && (!/^\d{4}-\d\d-\d\d$/.test(a.d) || a.d.startsWith("0000")))
  )
    return "Check date or shorten category";
  return "";
}
const months = [
  "jan january januar",
  "feb february februar",
  "mar march mär märz maerz mrz",
  "apr april",
  "may mai",
  "jun june juni",
  "jul july juli",
  "aug august",
  "sep sept september",
  "oct october okt oktober",
  "nov november",
  "dec december dez dezember",
];
const weekdays = [
  "sun sunday so sonntag",
  "mon monday mo montag",
  "tue tues tuesday di dienstag",
  "wed wednesday mi mittwoch",
  "thu thurs thursday do donnerstag",
  "fri friday fr freitag",
  "sat saturday sa samstag",
];
const lookup = (groups, x) =>
  groups.findIndex((g) => g.split(" ").includes(x.toLowerCase()));
const aliases = (groups) =>
  groups
    .join(" ")
    .split(" ")
    .sort((a, b) => b.length - a.length)
    .join("|");
const repeatWords = {
  "every 2 weeks": 8,
  "every other week": 8,
  "alle 2 wochen": 8,
  fortnightly: 8,
  biweekly: 8,
  "every 3 months": 9,
  quarterly: 9,
  vierteljährlich: 9,
  "every year": 10,
  yearly: 10,
  annually: 10,
  jährlich: 10,
  weekends: 11,
  wochenends: 11,
  "every mon wed fri": 6,
  "every tue thu": 7,
  "every 2 days": 4,
  "every other day": 4,
  "every day": 1,
  daily: 1,
  weekly: 3,
  monthly: 5,
  weekdays: 2,
  "every weekday": 2,
  täglich: 1,
  wöchentlich: 3,
  monatlich: 5,
  werktags: 2,
  "jeden tag": 1,
  "alle 2 tage": 4,
};
function parse(raw, d) {
  const today = iso(new Date()),
    t = { d, start: -1, end: -1, p: 4, r: 0, tag: "" },
    spans = [];
  Object.defineProperty(t, "spans", { value: spans });
  let s = raw,
    len = 60,
    dateHint = false,
    lead = null;
  // Mask matched characters without moving offsets in the original input.
  function take(hit, type) {
    if (!hit) return false;
    const start = hit.index,
      end = start + hit[0].length;
    spans.push({ start, end, type });
    s = s.slice(0, start) + " ".repeat(end - start) + s.slice(end);
    return true;
  }
  function match(re, type) {
    const hit = re.exec(s);
    take(hit, type);
    return hit;
  }
  let m = match(/(?:#|@)([\p{L}\d_-]+)/u, "tag");
  if (m) t.tag = m[1];
  m = match(/\bp([1-4])\b/i, "tag");
  if (m) t.p = +m[1];
  m = match(
    /(?:!\s*|\b(?:remind(?: me)?|erinnerung)\s+)(\d{1,4})\s*(minutes?|minuten?|min|m|hours?|h|stunden?)(?:\s+(?:before|vorher|early))?\b/i,
    "alarm",
  );
  if (m) lead = +m[1] * (/^[hs]/i.test(m[2]) ? 60 : 1);
  else if (match(/!off\b|\b(?:no reminder|ohne erinnerung)\b/i, "alarm"))
    lead = -1;
  m = match(
    /\b(?:every|each|jeden)\s+(?:mon(?:day|tag)?\s*,?\s*wed(?:nesday)?\s*,?\s*(?:and\s+|&\s*)?fri(?:day)?|montag\s*,?\s*mittwoch\s*,?\s*(?:und\s+)?freitag)\b/i,
    "repeat",
  );
  if (m) {
    dateHint = true;
    t.r = 6;
  }
  m = match(
    /\b(?:every|each|jeden)\s+(?:tue(?:sday)?\s*,?\s*(?:and\s+|&\s*)?thu(?:rsday)?|dienstag\s*,?\s*(?:und\s+)?donnerstag)\b/i,
    "repeat",
  );
  if (m) {
    dateHint = true;
    t.r = 7;
  }
  m = match(
    new RegExp("\\b(" + Object.keys(repeatWords).join("|") + ")\\b", "i"),
    "repeat",
  );
  if (m) {
    dateHint = true;
    t.r = repeatWords[m[1].toLowerCase()];
  }
  const intervalHit = match(
    /\b(?:every|alle)\s+(\d{1,3})\s+(days?|weeks?|months?|years?|tage?|wochen?|monate?|jahre?)\b/i,
    "repeat",
  );
  if (intervalHit) dateHint = true;
  function calendar(day, month, year) {
    let y = year
      ? (year.length === 2 ? 2000 : 0) + Number(year)
      : +today.slice(0, 4);
    for (let i = 0; i < 9; i++, y++) {
      let candidate =
        String(y).padStart(4, "0") + "-" + pad(+month) + "-" + pad(+day);
      if (!year && candidate < today) continue;
      if (isFinite(as(candidate)) && iso(as(candidate)) === candidate) {
        t.d = candidate;
        return;
      }
      if (year || +month !== 2 || +day !== 29) break;
    }
    t.problem = "That date doesn’t exist. Check the day and month.";
  }
  const month = "(" + aliases(months) + ")\\.?",
    num = "(\\d{1,2})(?:st|nd|rd|th|\\.)?",
    year = "(?:,?\\s+(\\d{4}))?",
    prefix = "\\b(?:(?:on|am)\\s+)?";
  m = match(/\b(?:(?:on|am)\s+)?(\d{4})-(\d\d?)-(\d\d?)\b/i, "date");
  if (m) calendar(m[3], m[2], m[1]);
  else if (
    (m = match(
      new RegExp(
        prefix + num + "\\s*(?:of\\s+)?" + month + year + "(?=\\s|$|,)",
        "i",
      ),
      "date",
    ))
  )
    calendar(m[1], lookup(months, m[2]) + 1, m[3]);
  else if (
    (m = match(
      new RegExp(prefix + month + "\\s*" + num + year + "(?=\\s|$|,)", "i"),
      "date",
    ))
  )
    calendar(m[2], lookup(months, m[1]) + 1, m[3]);
  else {
    m =
      /\b(?:(?:on|am)\s+)?(\d{1,2})([./])(\d{1,2})(?:\2(\d{4}|\d{2})|\.)?(?![\d./])/i.exec(
        s,
      );
    if (
      m &&
      m[2] === "." &&
      !m[4] &&
      (+m[3] > 12 ||
        /^(\s*(uhr|am|pm|to|bis)\b|\s*[-–])/.test(
          s.slice(m.index + m[0].length).toLowerCase(),
        ) ||
        /\b(at|um|from|von|bis|to)\s*$/i.test(s.slice(0, m.index)))
    )
      m = null;
    if (m) {
      take(m, "date");
      let us = m[2] === "/" && +m[3] > 12 && +m[1] <= 12;
      calendar(m[us ? 3 : 1], m[us ? 1 : 3], m[4]);
    }
  }
  if (!m) {
    m = match(
      /(?:^|(?<=\s))(day after tomorrow|übermorgen|tomorrow|tmrw|tmr|today|tod|heute|morgen|next week|nächste woche|next month|nächsten monat|this weekend|weekend|wochenende)\b/i,
      "date",
    );
    if (m) {
      const x = m[1].toLowerCase();
      t.d = /month|monat/.test(x)
        ? iso(
            new Date(as(today).getFullYear(), as(today).getMonth() + 1, 1, 12),
          )
        : plus(
            today,
            /weekend|wochenende/.test(x)
              ? (13 - as(today).getDay()) % 7
              : /week|woche/.test(x)
                ? 8 - (as(today).getDay() || 7)
                : /after|über/.test(x)
                  ? 2
                  : /^tom|^tm|morgen/.test(x)
                    ? 1
                    : 0,
          );
    } else if (
      (m = match(
        /\bin\s+(\d{1,3})\s*(days?|tage?n?|weeks?|wochen?|d|w)\b/i,
        "date",
      ))
    )
      t.d = plus(today, +m[1] * (/^w/i.test(m[2]) ? 7 : 1));
    else {
      const longDays = aliases(weekdays)
        .split("|")
        .filter((x) => x.length > 2)
        .join("|");
      m = match(
        new RegExp(
          "\\b(?:(every|each|jeden|am|on|next|this|nächsten)\\s+)?(" +
            longDays +
            "|(?:mo|di|mi|do|fr|sa|so)(?=\\s+(?:\\d|von\\b|um\\b|from\\b|at\\b)))\\b",
          "i",
        ),
        "date",
      );
      if (m) {
        const w = lookup(weekdays, m[2]),
          offset = (7 + w - as(today).getDay()) % 7;
        if (/^(every|each|jeden)$/i.test(m[1])) t.r = 3;
        t.d = /^(next|nächsten)$/i.test(m[1])
          ? plus(mon(today), 7 + ((w + 6) % 7))
          : plus(today, offset);
      }
    }
  }
  dateHint = dateHint || !!m;
  if (
    !dateHint &&
    (m = match(
      /\bin\s+(\d{1,3})\s*(minutes?|minuten?|min|m|hours?|stunden?|h)\b/i,
      "time",
    ))
  ) {
    const at = new Date(
      Date.now() + 60000 * +m[1] * (/^[hs]/i.test(m[2]) ? 60 : 1),
    );
    t.d = iso(at);
    t.start = at.getHours() * 60 + at.getMinutes();
  }
  m = match(
    /\b(?:(?:for|für)\s+)?(\d{1,4}(?:[.,]\d+)?)\s*(hours?|stunden?|hrs?|std|h|minutes?|minuten?|min|m)\b(?:\s*(\d{1,2})\s*(?:minutes?|minuten?|min|m)\b)?/i,
    "time",
  );
  if (m)
    len =
      Math.round(
        Number(m[1].replace(",", ".")) * (/^[hs]/i.test(m[2]) ? 60 : 1),
      ) + (+m[3] || 0);
  const part = "(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(am|pm|uhr))?";
  const range = new RegExp(
    "\\b(?:(?:from|von|at|um|ab)\\s+)?" +
      part +
      "\\s*(?:to|until|till|bis|[-–—])\\s*" +
      part +
      "\\b(?![:.]\\d)",
    "i",
  );
  function minutes(h, m, u, end = false) {
    const half = /^(am|pm)$/i.test(u);
    if (+m > 59 || +h > (half ? 12 : 23) || (half && +h === 0))
      return end && +h === 24 && !half && !+m ? 1440 : 9999;
    return (
      (half ? (+h % 12) + (/^pm$/i.test(u) ? 12 : 0) : +h) * 60 + (+m || 0)
    );
  }
  const military = match(
    /\b(?:(?:from|von|at|um|ab)\s+)?(\d\d?)(\d\d)\s*(?:to|bis|until|[-–—])\s*(\d\d?)(\d\d)(?:\s+Uhr)?\b/i,
    "time",
  );
  if (military) {
    t.start = minutes(military[1], military[2]);
    t.end = minutes(military[3], military[4], null, true);
  }
  const pair = !military && match(range, "time");
  if (pair) {
    const [, h, m, u, j, b, v] = pair;
    t.start = minutes(h, m, u);
    t.end = minutes(j, b, v, true);
    if (!u && /^pm$/i.test(v) && t.start < 720 && t.start + 720 < t.end)
      t.start += 720;
    if (
      !v &&
      +j > 0 &&
      +j < 12 &&
      !j.startsWith("0") &&
      t.start < 1440 &&
      t.end < t.start &&
      t.end + 720 > t.start &&
      ((+h <= 12 && !u) || /^pm$/i.test(u))
    )
      t.end += 720;
  } else if (t.start < 0) {
    m = match(
      /\b(?:(?:at|um)\s+)?(half past|quarter past|quarter to|halb|viertel nach|viertel vor)\s+(\d{1,2})(?:\s*(am|pm|Uhr))?\b/i,
      "time",
    );
    if (m) {
      const x = m[1].toLowerCase(),
        offset =
          x === "halb"
            ? -30
            : x === "half past"
              ? 30
              : /to|vor/.test(x)
                ? -15
                : 15;
      t.start = minutes(m[2], 0, m[3]) + offset;
      if (t.start < 0) t.problem = "Use a time within the same day.";
    } else if (
      (m = match(
        /\b(?:(?:at|um)\s+)?(noon|midday|midnight|mittag|mitternacht)\b/i,
        "time",
      ))
    )
      t.start = /midnight|mitternacht/i.test(m[1]) ? 0 : 720;
    else if ((m = match(/\b(?:at|um)\s+(\d{1,2})(\d{2})\b/i, "time")))
      t.start = minutes(m[1], m[2]);
    else {
      const single = new RegExp(
        "\\b(?:(at|um|from|von|ab)\\s+)?" + part + "\\b",
        "ig",
      );
      let hit;
      while ((hit = single.exec(s))) {
        const [, pref, h, min, u] = hit;
        if (
          !pref &&
          !min &&
          !u &&
          !(dateHint && s.slice(single.lastIndex).trim() === "") &&
          !/^\s+(?:in the |am )?(morning|afternoon|evening|tonight|morgens|nachmittags|abends|vormittag|nachmittag|abend)\b/i.test(
            s.slice(single.lastIndex),
          )
        )
          continue;
        t.start = minutes(h, min, u);
        take(hit, "time");
        break;
      }
    }
  }
  if (!pair && !military && t.start >= 0) {
    t.end = t.start + len;
    if (/(?:^|\s)(?:to|bis|until|till|[-–—])\s*$/i.test(s)) t.incomplete = true;
  }
  if (!pair && !military) {
    const period = match(
      /\b(?:(?:in the|this|am)\s+)?(morning|afternoon|evening|tonight|morgens|nachmittags|abends|vormittag|nachmittag|abend)\b/i,
      "time",
    );
    if (period) {
      const pm = /afternoon|evening|tonight|nachmittag|abend/i.test(period[1]);
      if (t.start < 0)
        t.start = !pm
          ? 540
          : /afternoon|nachmittag/i.test(period[1])
            ? 900
            : 1080;
      else if (pm && t.start < 720) t.start += 720;
      t.end = t.start + len;
    }
  }
  if (intervalHit) {
    const unit = {
      d: "day",
      t: "day",
      w: "week",
      m: "month",
      y: "year",
      j: "year",
    }[intervalHit[2][0].toLowerCase()];
    t.r = 12;
    t.custom = { unit, interval: +intervalHit[1] };
    if (!t.custom.interval) t.problem = "Choose an interval of at least one.";
    if (unit === "week")
      t.custom.days = [OrbitRepeat.codes[(as(t.d || today).getDay() + 6) % 7]];
  }
  if (!t.d && (t.r || t.start >= 0)) t.d = today;
  if (lead !== null && (lead > 1440 || (lead >= 0 && t.start < 0)))
    t.problem = "Add a start time and choose a reminder up to 24 hours early.";
  t.alert = lead ?? (t.start >= 0 ? 0 : -1);
  t.name = s.trim().replace(/\s+/g, " ");
  return t;
}
function leadLabel(n) {
  return n < 0
    ? "Off"
    : !n
      ? "At start"
      : n % 60 === 0
        ? n / 60 + "h before"
        : n + " min before";
}
function alertOptions(t) {
  const lead = t.alert ?? 0;
  return Array.from(new Set([-1, 0, 5, 10, 15, 30, 60, 120, 1440, lead]))
    .map(
      (x) =>
        '<option value="' +
        x +
        '" ' +
        (x === lead ? "selected" : "") +
        ">" +
        leadLabel(x) +
        "</option>",
    )
    .join("");
}
function suggest(value) {
  const hit = value.match(/(?:^|\s)([^\s]*)$/);
  if (!hit) return [];
  const stem = hit[1].toLowerCase(),
    before = value.slice(0, value.length - stem.length);
  let choices = [];
  if (/\b(?:to|bis|until|till)\s+$/i.test(before)) {
    const a = parse(before.trim().replace(/\s+(to|bis|until|till)$/i, ""), now);
    let start = a.start;
    if (start < 0) {
      const h = before.match(/(\d{1,2})\s+\S+\s+$/);
      if (h) start = Number(h[1]) * 60;
    }
    if (start >= 0)
      choices = [30, 60, 90, 120, 180]
        .map((n) => start + n)
        .filter((n) => n <= 1440)
        .map(clock);
  } else if (/\b(?:at|um|from|von)\s+$/i.test(before)) {
    choices =
      /^\d{1,2}$/.test(stem) && +stem < 24
        ? [stem + ":00", stem + ":30", stem + " Uhr"]
        : ["08:00", "12:00", "15:00", "18:00"];
  } else if (/\b\d{1,2}\.?\s+$/.test(before) && /^[a-zä]+$/.test(stem)) {
    choices = [
      "to",
      "bis",
      "Uhr",
      "am",
      "pm",
      ...months.flatMap((g) => g.split(" ")),
    ];
  } else if (stem.startsWith("!"))
    choices = ["!5m", "!10m", "!15m", "!30m", "!1h", "!off"];
  else if (stem.length >= 2) {
    choices = [
      "today",
      "tomorrow",
      "tonight",
      "morning",
      "afternoon",
      "evening",
      "next week",
      "next month",
      "heute",
      "morgen",
      "übermorgen",
      "every day",
      "every Monday",
      "every weekday",
      "weekdays",
      "weekly",
      "monthly",
      "täglich",
      "from",
      "von",
      "at",
      "um",
      "noon",
      "midnight",
      "for 1h",
      "for 30m",
      ...weekdays.flatMap((g) => g.split(" ").filter((x) => x.length > 3)),
      ...months.flatMap((g) => g.split(" ").filter((x) => x.length > 3)),
    ];
    if (/\b(every|next|on|jeden|am)\s+$/i.test(before))
      choices = weekdays.flatMap((g) => g.split(" "));
    if (/^\d{1,2}$/.test(stem) && +stem >= 1 && +stem <= 31) {
      const month = as(now).getMonth();
      choices = [0, 1, 2]
        .map((n) => stem + " " + months[(month + n) % 12].split(" ")[0])
        .filter((x) => !parse("x " + x, now).problem);
    }
  }
  return [...new Set(choices)]
    .filter((x) => x.toLowerCase().startsWith(stem) && x.toLowerCase() !== stem)
    .slice(0, 4)
    .map((x) => ({ text: x, value: before + x + " " }));
}
function decorate(field, read) {
  if (!field.parentElement) return;
  const wrap = document.createElement("div"),
    mirror = document.createElement("div"),
    list = document.createElement("div");
  wrap.className = "writer";
  mirror.className = "ink";
  mirror.setAttribute("aria-hidden", "true");
  field.before(wrap);
  wrap.append(mirror, field);
  list.className = "completions";
  (field.id === "captureInput" ? field.closest("form") : wrap).after(list);
  field.setAttribute("autocomplete", "off");
  field.setAttribute("spellcheck", "false");
  field.setAttribute("aria-autocomplete", "list");
  let selected = -1,
    choices = [];
  function closeList() {
    list.replaceChildren();
    selected = -1;
    choices = [];
  }
  function accept(n) {
    const choice = choices[n];
    if (!choice) return;
    field.value = choice.value;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    closeList();
  }
  function scroll() {
    mirror.scrollLeft = field.scrollLeft;
  }
  function paint() {
    const raw = field.value,
      a = read();
    let at = 0,
      html = "";
    for (const z of a.spans.slice().sort((x, y) => x.start - y.start)) {
      if (z.start < at) continue;
      html +=
        esc(raw.slice(at, z.start)) +
        '<mark class="' +
        z.type +
        '">' +
        esc(raw.slice(z.start, z.end)) +
        "</mark>";
      at = z.end;
    }
    mirror.innerHTML = html + esc(raw.slice(at)) + " ";
    scroll();
    requestAnimationFrame(scroll);
    closeList();
    if (document.activeElement !== field || field.selectionStart !== raw.length)
      return;
    choices = suggest(raw);
    choices.forEach((choice, n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = choice.text;
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => accept(n);
      list.append(b);
    });
  }
  field.addEventListener("keydown", (e) => {
    if (e.isComposing || !choices.length) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeList();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      selected =
        selected < 0
          ? e.key === "ArrowDown"
            ? 0
            : choices.length - 1
          : (selected + (e.key === "ArrowDown" ? 1 : -1) + choices.length) %
            choices.length;
      [...list.children].forEach((el, i) =>
        el.classList.toggle("picked", i === selected),
      );
      return;
    }
    if (
      (e.key === "Tab" && !e.shiftKey) ||
      (e.key === "Enter" && selected >= 0)
    ) {
      e.preventDefault();
      accept(Math.max(0, selected));
    }
  });
  field.addEventListener("input", paint);
  field.addEventListener("scroll", scroll);
  field.addEventListener("keyup", scroll);
  field.addEventListener("blur", () =>
    setTimeout(() => {
      if (!list.contains(document.activeElement)) closeList();
    }, 180),
  );
  paint();
}
function showPlan(el, a, raw) {
  const error = taskError(a);
  if (!raw) {
    el.innerHTML = "";
    return;
  }
  if (error && !a.incomplete) {
    el.textContent = error;
    return;
  }
  let target = a.d;
  if (target && a.r)
    for (let i = 0; i < 7 && !occurs(a, target); i++) target = plus(target, 1);
  const label = target
    ? fmt(target, {
        weekday: "long",
        day: "numeric",
        month: "short",
        ...(target.slice(0, 4) !== now.slice(0, 4) ? { year: "numeric" } : {}),
      })
    : "Inbox";
  const tags = [
    a.start >= 0 ? "Android reminder · " + leadLabel(a.alert) : "",
    a.r === 12 ? OrbitRepeat.label(a.custom) : a.r ? rules[a.r] : "",
    a.tag ? "#" + esc(a.tag) : "",
    a.p < 4 ? "P" + a.p : "",
  ]
    .filter(Boolean)
    .join(" · ");
  let html =
    '<div class="plan"><div class="when"><strong>' +
    esc(label) +
    "</strong>" +
    (a.start < 0
      ? ""
      : a.incomplete
        ? "<b>From " + clock(a.start) + "</b>"
        : "<b>" + clock(a.start) + " – " + clock(a.end) + "</b>") +
    "</div>";
  if (a.start >= 0 && a.start < 1440) {
    const end = a.incomplete ? a.start : a.end;
    const span = Math.min(24, Math.max(6, Math.ceil((end - a.start) / 60) + 2));
    const lo = Math.max(
      0,
      Math.min(24 - span, Math.floor((a.start + end) / 120 - span / 2)),
    );
    const pct = (m) =>
      Math.max(0, Math.min(100, ((m - lo * 60) * 100) / (span * 60)));
    const bar = (start, finish, cls) =>
      '<i class="' +
      cls +
      '" style="left:' +
      pct(start) +
      "%;width:" +
      (pct(finish) - pct(start)) +
      '%"></i>';
    const nearby = items(target).filter(
      (t) =>
        t.start >= 0 &&
        t.end > lo * 60 &&
        t.start < (lo + span) * 60 &&
        !done.has(key(t, target)),
    );
    const conflicts = nearby.filter(
      (t) => t.start < end && t.end > a.start && !a.incomplete,
    );
    const duration = end - a.start;
    html +=
      '<div class="track">' +
      nearby.map((t) => bar(t.start, t.end, "occupied")).join("") +
      bar(a.start, end, "proposed") +
      '</div><div class="scale">';
    for (let i = 0; i <= span; i++)
      if (
        i === 0 ||
        i === span ||
        (i % Math.ceil(span / 6) === 0 && span - i >= Math.ceil(span / 6))
      )
        html +=
          '<span style="left:' +
          (i * 100) / span +
          '%">' +
          pad(lo + i) +
          "</span>";
    html +=
      '</div><div class="legend">' +
      (a.incomplete
        ? "Enter an end time"
        : (duration >= 60 ? Math.floor(duration / 60) + "h " : "") +
          (duration % 60 ? (duration % 60) + "m" : "") +
          (nearby.length ? " <em>Existing tasks</em>" : "")) +
      "</div>";
    if (conflicts.length)
      html +=
        '<div class="conflict">Overlaps ' +
        conflicts
          .map(
            (t) =>
              esc(t.name) + " (" + clock(t.start) + "–" + clock(t.end) + ")",
          )
          .join(", ") +
        "</div>";
  }
  el.innerHTML =
    html + (tags ? '<div class="meta">' + tags + "</div>" : "") + "</div>";
}
function repeatPanel(t) {
  const c = t.r === 12 && t.custom ? t.custom : { unit: "week", interval: 1 };
  const options = (values, current, names = values) =>
    values
      .map(
        (v, i) =>
          '<option value="' +
          v +
          '" ' +
          (v === current ? "selected" : "") +
          ">" +
          names[i] +
          "</option>",
      )
      .join("");
  const codes = OrbitRepeat.codes,
    names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    anchor = codes[(as(t.d || now).getDay() + 6) % 7];
  return `<section id="scheduleBox">
 <div id="customControls">
 <div class="ruleLine"><label for="interval">Every</label><input id="interval" type="number" min="1" max="999" value="${c.interval}"><select aria-label="Frequency" id="unit">${options(OrbitRepeat.units, c.unit, ["Day(s)", "Week(s)", "Month(s)", "Year(s)"])}</select></div>
 <div id="dayPills" aria-label="Repeat on">${codes.map((x, i) => '<button type="button" aria-label="' + names[i] + '" id="pick' + x + '" aria-pressed="' + (c.days || [anchor]).includes(x) + '">' + names[i].slice(0, 2) + "</button>").join("")}</div>
 <div id="monthOptions"><select aria-label="Monthly pattern" id="pattern">${options(OrbitRepeat.patterns, c.pattern || "date", ["Same date", "Last day", "First", "Second", "Third", "Fourth", "Fifth", "Last"])}</select><select id="ordinalDay" aria-label="Day of week">${options(codes, c.weekday || anchor, names)}</select></div>
 </div>
 <div class="ruleLine"><label for="endHow">Ends</label><select id="endHow">${options(["never", "on", "after"], t.count ? "after" : t.until ? "on" : "never", ["Never", "On date", "After"])}</select><input id="until" aria-label="Last day" type="date" value="${esc(t.until || "")}"><input id="repeatCount" aria-label="Number of occurrences" type="number" min="1" max="730" value="${t.count || 10}"><span id="timesLabel">times</span></div>
 <div id="nextDates" aria-live="polite"></div></section>`;
}
function readSchedule() {
  const r = $("#repeat").selectedIndex,
    d = $("#dt").value,
    end = $("#endHow").value;
  const a = { r, d, until: r && end === "on" ? $("#until").value : "" };
  if (!r) return a;
  if (!d) return { ...a, problem: "Choose a start date." };
  if (end === "on" && !a.until) return { ...a, problem: "Choose an end date." };
  if (r === 12) {
    const c = (a.custom = {
      interval: Number($("#interval").value),
      unit: $("#unit").value,
    });
    if (c.unit === "week")
      c.days = OrbitRepeat.codes.filter(
        (x) => $("#pick" + x).getAttribute("aria-pressed") === "true",
      );
    if (c.unit === "month") {
      c.pattern = $("#pattern").value;
      if (!["date", "last_day"].includes(c.pattern))
        c.weekday = $("#ordinalDay").value;
    }
    if (!OrbitRepeat.validRule(c))
      return {
        ...a,
        problem:
          "Use an interval of 1–999 and select at least one weekday for weekly repeats.",
      };
    a.d = OrbitRepeat.take(d, c, 1, a.until)[0];
    if (!a.d) return { ...a, problem: "No matching dates in this range." };
    if (end === "after") {
      a.count = Number($("#repeatCount").value);
      a.until = OrbitRepeat.countEnd(a);
      if (!a.until)
        return {
          ...a,
          problem: "Enter 1–730 occurrences within the calendar range.",
        };
    }
  }
  return a;
}
function setupSchedule() {
  const repeat = $("#repeat"),
    how = $("#endHow"),
    unit = $("#unit"),
    out = $("#nextDates");
  function display(id, on) {
    $(id).hidden = !on;
    $(id).disabled = !on;
  }
  function refreshRule() {
    let custom = repeat.selectedIndex === 12;
    display("#scheduleBox", repeat.selectedIndex !== 0);
    display("#customControls", custom);
    display("#dayPills", unit.value === "week");
    display("#monthOptions", unit.value === "month");
    display("#ordinalDay", !["date", "last_day"].includes($("#pattern").value));
    how.options[2].disabled = !custom;
    if (!custom && how.value === "after") how.value = "never";
    display("#until", how.value === "on");
    display("#repeatCount", how.value === "after");
    display("#timesLabel", how.value === "after");
    $("#interval").disabled = !custom;
    $("#until").disabled = !repeat.selectedIndex || how.value !== "on";
    const a = readSchedule();
    if (!a.r || a.problem) {
      out.textContent = a.problem || "";
      return;
    }
    const dates = custom ? OrbitRepeat.take(a.d, a.custom, 4, a.until) : [];
    if (!custom)
      for (let i = 0; i < 1500 && dates.length < 4; i++) {
        const d = plus(a.d, i);
        if (a.until && d > a.until) break;
        if (occurs(a, d)) dates.push(d);
      }
    out.textContent = dates.length
      ? "Next · " +
        dates
          .map((d) =>
            fmt(d, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "2-digit",
            }),
          )
          .join("  ·  ") +
        (a.count ? "  ·  Ends " + a.until : "")
      : "No dates in this range.";
  }
  for (const x of OrbitRepeat.codes) {
    const b = $("#pick" + x);
    b.onclick = () => {
      b.setAttribute(
        "aria-pressed",
        String(b.getAttribute("aria-pressed") !== "true"),
      );
      refreshRule();
    };
  }
  $("#scheduleBox").oninput = refreshRule;
  $("#dt").onchange = refreshRule;
  repeat.onchange = refreshRule;
  refreshRule();
}

function taskSheet(t, existing) {
  const occurrence = existing && t.r;
  const title = existing ? "Task details" : "New task";
  return `<form class="taskSheet" aria-label="${title}" style="--ink:${palette[tone(t)][0]}">
    <div class="sheetBar"><h2 tabindex="-1" ${existing ? "autofocus" : ""}>${title}</h2>
      <button type="button" aria-label="Close" onclick="modal.close()">${lineIcon("M6 6l12 12M6 18 18 6")}</button></div>
    <div class="taskTitle">
      ${existing ? '<button id="taskTick" type="button" aria-label="Toggle completion"><i></i></button>' : ""}
      <textarea id="name" rows="1" dir="auto" aria-label="Task title" maxlength="500" required placeholder="Task title" ${existing ? "" : "autofocus"}></textarea>
    </div>
    <div class="taskNotes">
      <label for="description" aria-label="Description">${lineIcon("M4 5h16M4 10h16M4 15h12M4 20h8")}</label>
      <textarea id="description" aria-label="Description" rows="2" maxlength="10000" placeholder="Description" dir="auto"></textarea>
    </div>
    ${
      occurrence
        ? `<div class="editScope" aria-label="Apply edits to">
      <button type="button" id="one" aria-pressed="true">This date</button>
      <button type="button" id="series" aria-pressed="false">Entire series</button></div>`
        : ""
    }
    <details id="properties" ${existing ? "" : "open"}>
      <summary>
        <span>${lineIcon("M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4")}<span id="whenLabel"></span></span>
        <span>${lineIcon("M3 3h8l10 10-8 8L3 11z M7 7h.1")}<span id="tagLabel">${esc(t.tag || "Add category")}</span></span>
        ${lineIcon("m7 10 5 5 5-5")}
      </summary>
      <div class="propertyFields">
        <label>Category<input id="tag" maxlength="80" value="${esc(t.tag)}"></label>
        <label>Date · clear for Inbox<input type="date" id="dt" value="${esc(t.d)}"></label>
        <div class="pair">
          <label>Start<input type="time" id="start" value="${t.start < 0 ? "" : clock(t.start)}"></label>
          <label>End<input type="time" id="end" value="${t.end < 0 ? "" : clock(t.end % 1440)}"></label>
        </div>
        <div class="pair"><label>Repeat<select id="repeat">
          ${rules.map((x, k) => `<option ${k === t.r ? "selected" : ""}>${x}</option>`).join("")}
        </select></label><label>Priority<select id="priority">
          ${[1, 2, 3, 4].map((k) => `<option ${k === t.p ? "selected" : ""}>P${k}</option>`).join("")}
        </select></label></div>
        ${repeatPanel(t)}
        <label>Android reminder · timed tasks<select id="alertLead">${alertOptions(t)}</select></label>
        ${swatches(t)}
      </div>
    </details>
    <div id="err" role="alert"></div>
    <footer>${existing ? '<button type="button" id="del">Delete</button>' : ""}
      <button type="button" onclick="modal.close()">Cancel</button><button class="primary">Save</button>
    </footer>
  </form>`;
}

function askDescriptionScope(t, d, choices, onChoose) {
  const prompt = document.createElement("dialog");
  prompt.setAttribute("aria-labelledby", "scopeTitle");
  const label = fmt(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const buttons = {
    single: ["This task only", "Only " + label],
    following: ["This and following tasks", "From " + label + " onward"],
    series: ["Entire series", "Include earlier dates too"],
  };
  prompt.innerHTML = `<section class="moveSheet">
    <h2 id="scopeTitle">Apply changes to…</h2>
    <strong>${esc(parts(t)[0])}</strong>
    <p>${choices.length === 1 ? "To choose other dates, save the description separately from schedule changes." : "This applies to the description and any other edits."}</p>
    ${choices.map(k => `<button id="scope-${k}" type="button">${buttons[k][0]}<small>${buttons[k][1]}</small></button>`).join("")}
    <button type="button">Cancel</button></section>`;
  document.body.append(prompt);
  prompt.addEventListener("close", () => prompt.remove(), { once: true });
  prompt.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    prompt.close();
    if (b.id) onChoose(b.id.slice(6));
  };
  prompt.showModal();
}

function edit(
  i = null,
  detail = false,
  d = mode === 3 ? "" : date,
  seed = null,
) {
  const existing = i !== null;
  const t = seed || tasks[i] || parse("", d);
  if (!detail) {
    popup(
      '<form><h2>Quick add</h2><input id=name maxlength=500 placeholder="Gym mon from 12 to 3" autofocus required>' +
        "<p>Try “Gym 25 Dec from 12 to 3 !10m”</p><div id=hint role=status></div>" +
        '<div id=err></div><footer><button type=button onclick="modal.close()">Cancel</button>' +
        "<button type=button id=more>Details</button><button class=primary>Save</button></footer></form>",
    );
    const read = () => parse($("#name").value, d);
    decorate($("#name"), read);
    $("#more").onclick = () => edit(null, true, d, read());
    $("#name").oninput = () => {
      showPlan($("#hint"), read(), $("#name").value.trim());
      $("#err").textContent = "";
    };
    $("#modal form").onsubmit = (e) => {
      e.preventDefault();
      const a = read();
      if (a.start >= 0 && a.end < 0) a.end = a.start + 60;
      const issue = taskError(a);
      if (issue) return ($("#err").textContent = issue);
      saveTask(a, null);
    };
    return;
  }

  popup(taskSheet(t, existing));
  modal.scrollTop = 0;
  const name = $("#name"), notes = $("#description");
  name.value = t.name;
  notes.value = t.description ?? "";
  for (const field of [name, notes]) {
    const fit = () => {
      field.style.height = "auto";
      field.style.height = field.scrollHeight + "px";
    };
    field.addEventListener("input", fit);
    fit();
  }
  name.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      name.form.requestSubmit();
    }
  });
  setupSchedule();
  const hit = key(t, d);
  const recurring = existing && t.r !== 0;
  let single = false, initialSchedule;
  function scope(one) {
    single = one;
    $("#one").setAttribute("aria-pressed", String(one));
    $("#series").setAttribute("aria-pressed", String(!one));
    $("#dt").value = one ? d : t.d;
    $("#repeat").disabled = one;
    $("#repeat").selectedIndex = one ? 0 : t.r;
    $("#endHow").value = t.count ? "after" : t.until ? "on" : "never";
    $("#repeat").onchange();
    initialSchedule = JSON.stringify(readSchedule());
    $("#del").textContent = one ? "Skip date" : "Delete series";
    updateLabels();
  }
  function updateLabels() {
    const day = $("#dt").value;
    const time = $("#start").value;
    $("#whenLabel").textContent =
      (day
        ? fmt(day, { weekday: "short", day: "numeric", month: "short" })
        : "Inbox") +
      (time
        ? " · " + time + ($("#end").value ? " – " + $("#end").value : "")
        : "") +
      (recurring || $("#repeat").selectedIndex ? "  ↻" : "");
    $("#tagLabel").textContent = $("#tag").value || "Add category";
  }
  $("#properties").addEventListener("input", updateLabels);
  if (recurring) {
    $("#one").onclick = () => {
      if (!single) scope(true);
    };
    $("#series").onclick = () => {
      if (single) scope(false);
    };
    scope(true);
  } else updateLabels();
  if (existing) {
    const tick = $("#taskTick");
    const paint = () => {
      const yes = done.has(hit);
      tick.setAttribute("aria-pressed", String(yes));
      tick.setAttribute("aria-label", yes ? "Reopen task" : "Complete task");
      tick.firstElementChild.textContent = yes ? "✓" : "";
    };
    paint();
    tick.onclick = () => {
      toggle(i, d);
      paint();
    };
    $("#del").onclick = () => {
      if (
        !confirm(
          single
            ? "Skip this date?"
            : recurring
              ? "Delete the entire series?"
              : "Delete task?",
        )
      )
        return;
      record(
        single
          ? { id: hit, skip: true, done: false }
          : { id: t.id, deleted: true },
      );
      modal.close();
      refresh();
    };
  }
  $("#modal form").onsubmit = (e) => {
    e.preventDefault();
    const tm = (id) => ($(id).value ? $(id).valueAsNumber / 60000 : -1);
    const a = {
      name: name.value.replace(/\r?\n/g, " ").trim(),
      description: $("#description").value,
      ...readSchedule(),
      start: tm("#start"),
      end: tm("#end"),
      tag: $("#tag").value,
      color: $('input[name="shade"]:checked').value,
      p: $("#priority").selectedIndex + 1,
    };
    if (a.start >= 0 && a.end < 0) a.end = a.start + 60;
    if ((a.start > 0 || t.end === 1440) && a.end === 0) a.end = 1440;
    a.alert = a.start < 0 ? -1 : Number($("#alertLead").value);
    const issue = taskError(a);
    if (issue) {
      $("#properties").open = true;
      $("#err").textContent = issue;
      $("#err").scrollIntoView({ block: "center" });
      return;
    }
    if (recurring && a.description !== (t.description ?? "").replace(/\r\n?/g, "\n")) {
      const sameSchedule = JSON.stringify(readSchedule()) === initialSchedule;
      const choices = sameSchedule ? ["single", "following", "series"] :
        [single ? "single" : "series"];
      askDescriptionScope(t, d, choices, choice => {
        if (records.get(t.id) !== t || records.get(hit)?.skip) {
          $("#err").textContent = "Task changed. Reopen it before saving.";
          return;
        }
        if (!sameSchedule) return saveCurrent();
        const { name, description, start, end, tag, color, p, alert } = a;
        const fields = { name, description, start, end, tag, color, p, alert };
        let rows;
        if (choice === "single") {
          const copy = { ...fields, d, r: 0, id: crypto.randomUUID() };
          rows = [copy, { id: hit, done: false, skip: true }];
          if (done.has(hit)) rows.push({ id: key(copy, d), done: true, skip: false });
        } else if (choice === "following") {
          rows = OrbitRepeat.following(t, d, fields, records.values(), crypto.randomUUID());
        } else rows = [{ ...t, ...fields }];
        recordBatch(rows);
        date = d;
        modal.close();
        refresh();
      });
      return;
    }
    saveCurrent();
    function saveCurrent() {
      if (single) {
        // Saving an untouched occurrence must not remove it from the series.
        const original = {
          ...t,
          d,
          r: 0,
          until: "",
          color: t.color || "auto",
          description: t.description ?? "",
          alert: t.start < 0 ? -1 : (t.alert ?? 0),
        };
        if (Object.keys(a).every((k) => original[k] === a[k]))
          return modal.close();
        const completed = done.has(hit);
        record({ id: hit, skip: true, done: false });
        a.id = crypto.randomUUID();
        if (completed) record({ id: key(a, a.d), done: true, skip: false });
      }
      saveTask(a, single ? null : i, recurring && !single ? d : null);
    }
  };
}
let records = new Map(),
  pending = new Map(),
  database,
  busy = false,
  editing = false,
  stamp = 0;
const statusButton = $("#status"),
  message = $("#message");
function record(x) {
  recordBatch([x]);
}
function recordBatch(rows) {
  for (const x of rows) {
    x.rev = stamp = Math.max(
      Date.now() * 1024 + Math.floor(Math.random() * 1024),
      stamp + 1,
    );
    records.set(x.id, x);
    pending.set(x.id, x);
  }
  persist(rows);
  statusButton.textContent = "Saving…";
  setTimeout(sync, 60);
}
function persist(list) {
  if (!database) return;
  let tx = database.transaction("tasks", "readwrite");
  for (let x of list)
    tx.objectStore("tasks").put({ ...x, dirty: pending.has(x.id) });
  tx.onabort = () =>
    (message.textContent = "Local storage failed. Stay online until synced.");
}
function refresh() {
  tasks = Array.from(records.values()).filter(
    (x) => !x.id.includes("@") && !x.deleted,
  );
  done = new Set(
    Array.from(records.values())
      .filter((x) => x.done)
      .map((x) => x.id),
  );
  render();
}
function saveTask(a, i, keepDate = null) {
  if (widgetAdd) {
    const task = { ...a, id: crypto.randomUUID(), rev: Date.now() * 1024 };
    if (!valid(task) || !OrbitAdd.create(JSON.stringify(task))) {
      $("#err").textContent = "Couldn’t save. Check the task details and try again.";
      return;
    }
    modal.close();
    return;
  }
  let t = {
    ...a,
    id: i === null ? (a.id ?? crypto.randomUUID()) : tasks[i].id,
  };
  record(t);
  if (a.d) {
    date = keepDate && occurs(a, keepDate) ? keepDate : a.d;
    for (let n = 0; n < 7 && !occurs(a, date); n++) date = plus(date, 1);
    if (mode === 3) mode = 1;
  } else mode = 3;
  modal.close();
  refresh();
}
function toggle(i, d = mode === 3 ? "" : date) {
  let id = key(tasks[i], d);
  record({ id, done: !done.has(id), skip: false });
  refresh();
}
async function sync() {
  if (busy || modal.open || $("#gate").hidden === false) return;
  busy = true;
  const batch = [];
  let bytes = 2,
    retry = false;
  // Stay below the API body limit even for large backups and non-ASCII notes.
  const encoder = new TextEncoder();
  for (const change of pending.values()) {
    bytes += encoder.encode(JSON.stringify(change)).length + 1;
    if (batch.length && (batch.length === 50 || bytes > 280000)) break;
    batch.push(change);
  }
  try {
    let r = await fetch("/api/tasks", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout?.(14000),
      ...(batch.length
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Orbit": "1" },
            body: JSON.stringify(batch),
          }
        : {}),
    });
    if (r.status === 401) {
      lock();
      return;
    }
    if (!r.ok || !r.headers.get("content-type")?.includes("application/json"))
      throw Error(r.status);
    let data = await r.json();
    let changed = [];
    for (let x of data.records) {
      let old = records.get(x.id);
      if (!old || x.rev > old.rev) {
        records.set(x.id, x);
        changed.push(x);
      }
      if (pending.has(x.id) && x.rev >= pending.get(x.id).rev) {
        pending.delete(x.id);
        changed.push(records.get(x.id));
      }
      stamp = Math.max(stamp, x.rev);
    }
    persist(changed);
    if (changed.length && !modal.open) refresh();
    statusButton.textContent = pending.size ? "Saving…" : "● Synced";
    message.textContent = database
      ? ""
      : "Device storage unavailable. Keep this window online.";
    retry = pending.size > 0;
  } catch (e) {
    statusButton.textContent = "↻ Retry";
    message.textContent =
      e.message === "422"
        ? "A task has an invalid value. Check dates and times."
        : (pending.size ? pending.size + " unsynced change(s). " : "") +
          "Offline or session expired. Reconnect or reload to sign in.";
  } finally {
    busy = false;
    if (retry) setTimeout(sync, 300);
  }
}
async function startPlanner() {
  enableCalendarDrag();
  let url = new URL(location.href);
  mode = [0, 1, 2, 3].includes(Number(url.searchParams.get("mode") ?? 1))
    ? Number(url.searchParams.get("mode") ?? 1)
    : 1;
  date =
    /^\d{4}-\d\d-\d\d$/.test(url.searchParams.get("date")) &&
    isFinite(as(url.searchParams.get("date")))
      ? url.searchParams.get("date")
      : now;
  try {
    database = await new Promise((ok, no) => {
      let r = indexedDB.open("orbit-planner", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("tasks", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = no;
    });
    let cached = await new Promise((ok, no) => {
      let q = database.transaction("tasks").objectStore("tasks").getAll();
      q.onsuccess = () => ok(q.result);
      q.onerror = no;
    });
    for (let x of cached) {
      let dirty = x.dirty;
      delete x.dirty;
      records.set(x.id, x);
      stamp = Math.max(stamp, x.rev);
      if (dirty) pending.set(x.id, x);
    }
  } catch {
    message.textContent = "Local storage unavailable.";
  }
  refresh();
  // Reveal the cached planner immediately. A first install needs a server snapshot.
  const fetched = !records.size && !url.searchParams.has("add");
  if (fetched) await sync();
  if (!$("#gate").hidden) return;
  $("#startup").hidden = true;
  $("main").inert = false;
  const target = url.searchParams.get("task");
  if (target && /^[a-f0-9-]{36}$/.test(target)) {
    const requested = date;
    url.searchParams.delete("task");
    history.replaceState(null, "", url);
    if (!fetched) await sync();
    if (!modal.open && $("#gate").hidden && date === requested) {
      const task = items(requested).find((t) => t.id === target);
      if (task) edit(tasks.indexOf(task), true, requested);
      else
        message.textContent =
          "Task unavailable on this date. Check sync or refresh the widget.";
    }
  } else {
    if (url.searchParams.has("add")) {
      history.replaceState(null, "", "/");
      edit();
    }
    if (!fetched) sync();
  }
  setInterval(() => {
    if (!document.hidden) sync();
  }, 60000);
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  modal.addEventListener("close", () => {
    refresh();
    sync();
  });
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("/sw.js")
      .catch(
        () =>
          (message.textContent = "Offline launch unavailable in this browser."),
      );
}
function settings() {
  popup(
    '<h2>Orbit settings</h2><p>Use your permanent Netlify address on each device. Tap the sync indicator to refresh. Changes to the same task use the latest edit.</p><p>Quick add accepts “Gym mon from 12 to 3”, “Study every Monday 14:00 for 2h #uni p2” or a date like 2027-01-15. Dates use day/month order. Try “gym 25 Dec 12 to 15 Uhr”. Use Tab to complete a suggestion or choose with ↑ ↓ and Enter. Timed tasks default to a start alert in the updated Android companion. Add !10m for ten minutes early or !off to silence a task. Enable alerts on the phone and sync first.</p><p>Install from your browser menu for standalone use. Add Android widgets with Orbit Companion.</p><button id=download>Export backup</button><button id=signout>Sign out</button><label>Import a synced Orbit JSON backup · missing records only<input type=file accept=".json,application/json" id=restore></label><p id=restoreNote role=status></p><button onclick="modal.close()">Close</button>',
  );
  $("#signout").onclick = async () => {
    if (pending.size) {
      $("#restoreNote").textContent = "Wait for sync before signing out.";
      return;
    }
    try {
      const r = await post("/api/logout", {});
      if (!r.ok) throw Error();
      localStorage.removeItem("orbitUntil");
      if (database) {
        database.close();
        indexedDB.deleteDatabase("orbit-planner");
      }
      location.reload();
    } catch {
      $("#restoreNote").textContent = "Reconnect to sign out.";
    }
  };
  $("#restore").onchange = async (e) => {
    const note = $("#restoreNote"),
      file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error();
      const rows = JSON.parse(await file.text());
      if (
        !Array.isArray(rows) ||
        !rows.every(
          (x) =>
            valid(x) &&
            JSON.stringify({ ...x, description: undefined }).length < 5000,
        )
      )
        throw Error();
      const missing = rows.filter((x) => !records.has(x.id));
      if (!missing.length) {
        note.textContent = "Nothing new to import.";
        return;
      }
      if (
        !confirm(
          "Import " +
            missing.length +
            " missing records? Existing records will be kept.",
        )
      )
        return;
      for (let row of missing) record(row);
      modal.close();
      refresh();
    } catch {
      note.textContent = "Choose a valid Orbit web JSON backup up to 5 MB.";
    }
  };
  $("#download").onclick = () => {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify([...records.values()])], {
        type: "application/json",
      }),
    );
    a.download = "Orbit-" + now + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
}
const day = (s) =>
  typeof s === "string" &&
  (!s ||
    (/^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s));
const int = (x, l, h) => Number.isInteger(x) && x >= l && x <= h;
function valid(x) {
  if (
    !x ||
    typeof x.id != "string" ||
    (x.description !== undefined &&
      (typeof x.description !== "string" || x.description.length > 10000)) ||
    !Number.isSafeInteger(x.rev) ||
    x.rev <= 0 ||
    x.rev > Date.now() * 1024 + 86400000 * 1024
  )
    return false;
  if (/^([a-f0-9-]{36})@/.test(x.id))
    return (
      day(x.id.slice(37)) &&
      typeof x.done === "boolean" &&
      typeof x.skip === "boolean"
    );
  return (
    /^[a-f0-9-]{36}$/.test(x.id) &&
    (x.deleted === true ||
      (typeof x.name === "string" &&
        x.name.trim().length > 0 &&
        x.name.length <= 500 &&
        typeof x.tag === "string" &&
        x.tag.length <= 80 &&
        day(x.d) &&
        (x.alert === undefined || int(x.alert, -1, 1440)) &&
        int(x.p, 1, 4) &&
        (x.color === undefined ||
          [
            "auto",
            "sky",
            "violet",
            "coral",
            "gold",
            "aqua",
            "peach",
            "green",
            "rose",
            "iris",
            "pink",
            "slate",
          ].includes(x.color)) &&
        int(x.r, 0, 12) &&
        OrbitRepeat.valid(x) &&
        (x.until === undefined ||
          x.until === "" ||
          (x.r > 0 && day(x.until) && x.until >= x.d)) &&
        ((x.start === -1 && x.end === -1) ||
          (int(x.start, 0, 1439) && int(x.end, x.start + 1, 1440))) &&
        (x.d || (x.r === 0 && x.start === -1))))
  );
}

function post(url, data) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Orbit": "1" },
    body: JSON.stringify(data),
  });
}
function lock(info = "") {
  $("#startup").hidden = true;
  $("main").inert = true;
  if (modal.open) modal.close();
  $("#gate").hidden = false;
  $("#authError").textContent = info;
  $("#secret").focus();
}
let widgetAdd = false;
async function boot() {
  if (typeof OrbitAdd !== "undefined" && document.body.dataset.widget === "add") {
    widgetAdd = true;
    mode = 0;
    date = OrbitAdd.day();
    for (const row of JSON.parse(OrbitAdd.schedule())) records.set(row.id, row);
    tasks = [...records.values()].filter(x => !x.id.includes("@") && !x.deleted);
    done = new Set([...records.values()].filter(x => x.done).map(x => x.id));
    modal.addEventListener("close", () => OrbitAdd.dismiss());
    modal.addEventListener("click", event => {
      if (event.target !== modal) return;
      const box = modal.getBoundingClientRect();
      if (event.clientY < box.top || event.clientY > box.bottom ||
          event.clientX < box.left || event.clientX > box.right) modal.close();
    });
    edit();
    $("#name").placeholder = "Task name, date, time…";
    $("#modal h2").textContent = "Quick add · " + short(date);
    return;
  }
  $("#gate").hidden = true;
  $("main").inert = true;
  if (location.hostname === "127.0.0.1")
    $("#loginText").textContent =
      "Use the key from .data/access-key in your project folder. This is your local planner.";
  $("#signin").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await post("/api/login", { key: $("#secret").value.trim() });
      if (!r.ok) {
        lock(
          r.status === 503
            ? "Configure ORBIT_KEY in Netlify and redeploy."
            : "Access key rejected.",
        );
        return;
      }
      $("#secret").value = "";
      $("#gate").hidden = true;
      $("#startup").hidden = false;
      location.reload();
    } catch {
      lock("Could not connect. Check the server.");
    }
  };
  try {
    const r = await fetch("/api/session", {
      cache: "no-store",
      signal: AbortSignal.timeout?.(10000),
    });
    if (!r.ok || !(await r.json()).ok) {
      lock(
        r.status === 503
          ? "Set ORBIT_KEY for production functions and redeploy."
          : "",
      );
      return;
    }
    try {
      localStorage.setItem("orbitUntil", String(Date.now() + 7 * 86400000));
    } catch {}
  } catch {
    let latest = 0;
    try {
      latest = Number(localStorage.getItem("orbitUntil"));
    } catch {}
    if (!(latest > Date.now())) {
      lock("Connect to your Orbit server to sign in.");
      return;
    }
  }
  $("#gate").hidden = true;
  try {
    await startPlanner();
  } catch {
    lock("Unable to load the planner. Reload to try again.");
  }
}
boot();
