package app.orbit.widget;

import android.content.*;
import java.time.*;
import java.util.*;
import org.json.*;

class Store {
  final SharedPreferences p;
  final ArrayList<Task> tasks = new ArrayList<>();
  final Map<String, JSONObject> flags = new HashMap<>();

  Store(Context c) {
    p = c.getSharedPreferences("widget", 0);
    try {
      JSONArray rows =
          new JSONObject(p.getString("cache", "{\"records\":[]}")).getJSONArray("records");
      for (int n = 0; n < rows.length(); n++) {
        JSONObject o = rows.getJSONObject(n);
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
        t.tag = o.optString("tag");
        t.color = o.optString("color","auto");
        t.alert = o.optInt("alert", 0);
        t.priority = o.getInt("p");
        t.start = o.getInt("start");
        t.mins = o.getInt("end") - t.start;
        t.repeat = Task.rules[o.getInt("r")];
        tasks.add(t);
      }
      for (String k : p.getAll().keySet())
        if (k.startsWith("out:") && k.contains("@"))
          flags.put(k.substring(4), new JSONObject(p.getString(k, "{}")));
    } catch (Exception e) {
      tasks.clear();
    }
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

  void toggle(String id, LocalDate d) {
    for (Task t : day(d))
      if (t.id.equals(id)) {
        try {
          String key = t.key(d);
          JSONObject x =
              new JSONObject()
                  .put("id", key)
                  .put("rev", System.currentTimeMillis() * 1024L + new Random().nextInt(1024))
                  .put("done", !done(t, d))
                  .put("skip", false);
          p.edit().putString("out:" + key, x.toString()).apply();
        } catch (Exception ignored) {
        }
        break;
      }
  }
}
