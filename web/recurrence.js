// Shared by the browser and the Netlify functions. All calculations use calendar dates.
globalThis.OrbitRepeat = (() => {
  const codes = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"],
    units = ["day", "week", "month", "year"],
    patterns = [
      "date",
      "last_day",
      "first",
      "second",
      "third",
      "fourth",
      "fifth",
      "last",
    ];
  const iso = (d) => d.toISOString().slice(0, 10),
    weekday = (d) => (d.getUTCDay() + 6) % 7,
    ms = 86400000;
  const int = (x, max) => Number.isInteger(x) && x >= 1 && x <= max;
  function validRule(c) {
    if (
      !c ||
      !units.includes(c.unit) ||
      !int(c.interval, 999) ||
      Object.keys(c).some(
        (k) => !["unit", "interval", "days", "pattern", "weekday"].includes(k),
      )
    )
      return false;
    if (c.unit === "week")
      return (
        !("pattern" in c) &&
        !("weekday" in c) &&
        Array.isArray(c.days) &&
        c.days.length > 0 &&
        c.days.length <= 7 &&
        new Set(c.days).size === c.days.length &&
        c.days.every((x) => codes.includes(x))
      );
    if ("days" in c) return false;
    if (c.unit !== "month") return !("pattern" in c) && !("weekday" in c);
    if (c.pattern === undefined || ["date", "last_day"].includes(c.pattern))
      return !("weekday" in c);
    return patterns.includes(c.pattern) && codes.includes(c.weekday);
  }
  // Generate only candidate periods. Invalid dates such as February 30 are skipped.
  function* dates(start, c) {
    const base = new Date(start);
    if (!validRule(c) || !Number.isFinite(+base)) return;
    const y = base.getUTCFullYear(),
      m = base.getUTCMonth(),
      n = base.getUTCDate(),
      monday = +base - weekday(base) * ms;
    const days = (c.days || []).map((x) => codes.indexOf(x)).sort();
    for (let i = 0; i < 10000; i++) {
      const step = i * c.interval;
      if (c.unit === "day" || c.unit === "week") {
        for (const offset of c.unit === "week" ? days : [0]) {
          const d = new Date(
            c.unit === "week"
              ? monday + (7 * step + offset) * ms
              : +base + step * ms,
          );
          if (!Number.isFinite(+d) || d.getUTCFullYear() > 9999) return;
          if (d >= base) yield iso(d);
        }
      } else {
        const d = new Date(base);
        d.setUTCFullYear(y, m + step * (c.unit === "year" ? 12 : 1), 1);
        if (!Number.isFinite(+d) || d.getUTCFullYear() > 9999) return;
        const end = new Date(d);
        end.setUTCMonth(d.getUTCMonth() + 1, 0);
        let num = n,
          idx = codes.indexOf(c.weekday);
        if (c.pattern === "last_day") num = end.getUTCDate();
        else if (c.pattern === "last")
          num = end.getUTCDate() - ((weekday(end) - idx + 7) % 7);
        else if (idx >= 0)
          num =
            1 +
            ((idx - weekday(d) + 7) % 7) +
            7 * (patterns.indexOf(c.pattern) - 2);
        if (num > end.getUTCDate()) continue;
        d.setUTCDate(num);
        if (d >= base) yield iso(d);
      }
    }
  }
  function matches(t, d) {
    if (!d || d < t.d || (t.until && d > t.until) || !validRule(t.custom))
      return false;
    const a = new Date(t.d),
      b = new Date(d),
      c = t.custom,
      delta = (b - a) / ms;
    if (c.unit === "day") return delta % c.interval === 0;
    if (c.unit === "week")
      return (
        Math.floor((delta + weekday(a)) / 7) % c.interval === 0 &&
        c.days.includes(codes[weekday(b)])
      );
    const months =
      (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
      b.getUTCMonth() -
      a.getUTCMonth();
    if (months % (c.interval * (c.unit === "year" ? 12 : 1))) return false;
    if (!c.pattern || c.pattern === "date")
      return b.getUTCDate() === a.getUTCDate();
    const last = new Date(b);
    last.setUTCMonth(b.getUTCMonth() + 1, 0);
    if (c.pattern === "last_day") return b.getUTCDate() === last.getUTCDate();
    return (
      codes[weekday(b)] === c.weekday &&
      (c.pattern === "last"
        ? b.getUTCDate() + 7 > last.getUTCDate()
        : Math.floor((b.getUTCDate() - 1) / 7) ===
          patterns.indexOf(c.pattern) - 2)
    );
  }
  function take(start, c, n, until) {
    const result = [];
    for (const d of dates(start, c)) {
      if (until && d > until) break;
      result.push(d);
      if (result.length >= n) break;
    }
    return result;
  }
  function countEnd(t) {
    if (!int(t.count, 730) || !t.d || !validRule(t.custom)) return null;
    const a = take(t.d, t.custom, t.count);
    return a.length === t.count ? a.at(-1) : null;
  }
  // Keep the old ID for history. A new series starts at the selected occurrence.
  // Both parts are ordinary Orbit records, including on older offline clients.
  function following(t, date, fields, records, id) {
    if (date === t.d) return [{ ...t, ...fields }];
    const before = { ...t, until: iso(new Date(Date.parse(date) - ms)) };
    const after = { ...t, ...fields, d: date, id };
    const rows = [after, before];
    if (t.count) {
      // Skips still consume a scheduled occurrence.
      const scheduled = take(t.d, t.custom, t.count);
      before.count = scheduled.indexOf(date);
      before.until = scheduled[before.count - 1];
      after.count = t.count - before.count;
    }
    // A series on the 31st may be edited on Feb 28. Anchor it to the
    // nearest full-length month and suppress the overlapping dates.
    const months = { 5: 1, 9: 3, 10: 12 }[t.r];
    if (months && date.slice(8) !== t.d.slice(8)) {
      const anchor = new Date(date);
      do {
        anchor.setUTCMonth(anchor.getUTCMonth() - months, 1);
        const end = new Date(anchor);
        end.setUTCMonth(end.getUTCMonth() + 1, 0);
        anchor.setUTCDate(Math.min(Number(t.d.slice(8)), end.getUTCDate()));
        after.d = iso(anchor);
        rows.push({ id: id + "@" + after.d, done: false, skip: true });
      } while (after.d > t.d && after.d.slice(8) !== t.d.slice(8));
    }
    for (const flag of records) {
      if (!flag.id.startsWith(t.id + "@") || !(flag.done || flag.skip)) continue;
      const day = flag.id.slice(t.id.length + 1);
      if (day >= date && (!t.until || day <= t.until))
        rows.push({ ...flag, id: id + "@" + day });
    }
    return rows;
  }
  function valid(t) {
    if (t.r !== 12) return t.custom === undefined && t.count === undefined;
    return (
      !!t.d &&
      validRule(t.custom) &&
      matches(t, t.d) &&
      (t.count === undefined || (!!t.until && countEnd(t) === t.until))
    );
  }
  function label(c) {
    if (!validRule(c)) return "Custom";
    const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    let s =
      "Every " + (c.interval === 1 ? c.unit : c.interval + " " + c.unit + "s");
    if (c.days)
      s +=
        " · " +
        codes
          .filter((x) => c.days.includes(x))
          .map((x) => names[codes.indexOf(x)])
          .join(", ");
    if (c.weekday)
      s += " · " + c.pattern + " " + names[codes.indexOf(c.weekday)];
    if (c.pattern === "last_day") s += " · last day";
    return s;
  }
  return {
    codes,
    units,
    patterns,
    validRule,
    valid,
    matches,
    take,
    countEnd,
    following,
    label,
  };
})();
