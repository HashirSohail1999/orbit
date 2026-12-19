import "../web/recurrence.js";
const day = (s) =>
  typeof s === "string" &&
  (!s ||
    (/^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s));
const int = (x, l, h) => Number.isInteger(x) && x >= l && x <= h;
export function valid(x) {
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
// Treat occurrence state, deletions and task bodies as independently versioned records.
export async function exchange(store, changes) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const prior = await store.getWithMetadata("planner", { type: "json" });
    const records = new Map((prior?.data ?? []).map((x) => [x.id, x]));
    let modified = false;
    for (const x of changes) {
      if ((records.get(x.id)?.rev ?? 0) < x.rev) {
        // An older web client can still send a full task without the new field.
        // Clearing notes explicitly sends an empty string.
        const old = records.get(x.id);
        records.set(
          x.id,
          old?.description && x.name && x.description === undefined
            ? { ...x, description: old.description }
            : x,
        );
        modified = true;
      }
    }
    const snapshot = [...records.values()];
    if (!modified) return snapshot;
    if (prior && !prior.etag) throw Error("Missing storage revision");
    const write = await store.setJSON(
      "planner",
      snapshot,
      prior ? { onlyIfMatch: prior.etag } : { onlyIfNew: true },
    );
    if (write.modified) return snapshot;
  }
  throw Error("Concurrent updates. Try again.");
}
