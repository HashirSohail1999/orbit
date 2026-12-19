package app.orbit.widget;

import android.content.*;
import java.time.*;
import java.util.*;
import org.json.*;

class Store {
  final SharedPreferences p;
  final ArrayList<Task> tasks = new ArrayList<>();
  final Map<String, JSONObject> records = new LinkedHashMap<>();
  final Map<String, JSONObject> flags = new HashMap<>();

  Store(Context c) {
    p = c.getSharedPreferences("widget", 0);
    try {
      JSONArray rows =
          new JSONObject(p.getString("cache", "{\"records\":[]}")).getJSONArray("records");
      for (int n = 0; n < rows.length(); n++) {
        JSONObject item = rows.optJSONObject(n);
        if (item != null && item.has("id")) records.put(item.optString("id"), item);
      }
      // A pending edit must be visible to subsequent opens, even while offline.
      for (Map.Entry<String, ?> entry : p.getAll().entrySet()) {
        if (!entry.getKey().startsWith("out:")) continue;
        try {
          JSONObject pending = new JSONObject((String) entry.getValue());
          String id = pending.getString("id");
          if (!records.containsKey(id) || pending.optLong("rev") >= records.get(id).optLong("rev"))
            records.put(id, pending);
        } catch (Exception malformed) {
          android.util.Log.w("Orbit", "Skipped invalid pending record");
        }
      }
      for (JSONObject o : records.values()) {
        try {
          String id = o.getString("id");
          if (id.contains("@")) {
            flags.put(id, o);
            continue;
          }
          if (o.optBoolean("deleted") || o.optString("d").isEmpty()) continue;
          Task t = new Task(LocalDate.parse(o.getString("d")));
          t.id = id;
          t.custom = o.optJSONObject("custom");
          if (!o.optString("until").isEmpty()) t.until = LocalDate.parse(o.getString("until"));
          t.name = o.getString("name");
          t.description = o.optString("description");
          t.tag = o.optString("tag");
          t.color = o.optString("color", "auto");
          t.alert = o.optInt("alert", 0);
          t.priority = o.getInt("p");
          t.start = o.getInt("start");
          t.mins = o.getInt("end") - t.start;
          t.repeat = Task.rules[o.getInt("r")];
          tasks.add(t);
        } catch (Exception malformed) {
          android.util.Log.w("Orbit", "Skipped invalid task record");
        }
      }
    } catch (Exception e) {
      android.util.Log.w("Orbit", "Incomplete widget cache");
    }
  }

  boolean finishedOn(Task t, LocalDate occurrence, LocalDate day) {
    JSONObject state = flags.get(t.key(occurrence));
    if (state == null || !state.optBoolean("done")) return false;
    return Instant.ofEpochMilli(state.optLong("rev") / 1024L)
        .atZone(ZoneId.systemDefault())
        .toLocalDate()
        .equals(day);
  }

  boolean done(Task t, LocalDate d) {
    JSONObject state = flags.get(t.key(d));
    return state != null && state.optBoolean("done");
  }

  ArrayList<Task> day(LocalDate d) {
    ArrayList<Task> a = new ArrayList<>();
    for (Task t : tasks) {
      JSONObject f = flags.get(t.key(d));
      if (t.on(d) && (f == null || !f.optBoolean("skip"))) a.add(t);
    }
    a.sort((x, y) -> x.start - y.start);
    return a;
  }

  void complete(String id, LocalDate d, boolean desired) {
    for (Task t : day(d))
      if (t.id.equals(id)) {
        try {
          if (done(t, d) == desired) return;
          String key = t.key(d);
          long prior = flags.containsKey(key) ? flags.get(key).optLong("rev") : 0;
          JSONObject x =
              new JSONObject()
                  .put("id", key)
                  .put(
                      "rev",
                      Math.max(
                          prior + 1,
                          System.currentTimeMillis() * 1024L + new Random().nextInt(1024)))
                  .put("done", desired)
                  .put("skip", false);
          flags.put(key, x);
          p.edit().putString("out:" + key, x.toString()).apply();
        } catch (Exception ignored) {
        }
        break;
      }
  }
}
