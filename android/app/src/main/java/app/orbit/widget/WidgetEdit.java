package app.orbit.widget;

import android.content.SharedPreferences;
import java.time.LocalDate;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/** Work on the actual sync record so optional metadata and custom rules survive editing. */
final class WidgetEdit {
  final String id;
  final long revision;
  final LocalDate occurrence;
  final boolean recurring;
  String name, description, tag;
  LocalDate date;
  int start, end, priority, reminder;
  boolean series;

  WidgetEdit(JSONObject row, LocalDate day) throws JSONException {
    id = row.getString("id");
    revision = row.getLong("rev");
    occurrence = date = day;
    recurring = row.getInt("r") != 0;
    name = row.getString("name");
    tag = row.optString("tag");
    description = row.optString("description");
    start = row.getInt("start");
    end = row.getInt("end");
    priority = row.getInt("p");
    reminder = start < 0 ? -1 : row.optInt("alert", 0);
  }

  boolean changed(JSONObject row) {
    return !name.equals(row.optString("name"))
        || !description.equals(row.optString("description"))
        || !tag.equals(row.optString("tag"))
        || !date.equals(occurrence)
        || start != row.optInt("start")
        || end != row.optInt("end")
        || priority != row.optInt("p")
        || (start >= 0 && reminder != row.optInt("alert", 0));
  }

  private static void queue(Store db, SharedPreferences.Editor editor, JSONObject row)
      throws JSONException {
    String key = row.getString("id");
    JSONObject old = db.records.get(key);
    long prior = old == null ? 0 : old.optLong("rev");
    row.put("rev", Math.max(prior + 1, System.currentTimeMillis() * 1024L));
    editor.putString("out:" + key, row.toString());
  }

  private static JSONObject state(String key, boolean done, boolean skip) throws JSONException {
    return new JSONObject().put("id", key).put("done", done).put("skip", skip);
  }

  boolean save(Store db) throws JSONException {
    return save(db, false);
  }

  boolean save(Store db, boolean following) throws JSONException {
    name = name.trim();
    if (name.isEmpty() || name.length() > 500)
      throw new IllegalArgumentException("Enter a task title.");
    if (tag.length() > 80 || description.length() > 10000)
      throw new IllegalArgumentException("Shorten the category or description.");
    if (start == -1 ? end != -1 : start < 0 || start >= end || end > 1440)
      throw new IllegalArgumentException("Choose an end time after the start.");
    if (priority < 1 || priority > 4 || reminder < -1 || reminder > 1440)
      throw new IllegalArgumentException("Check priority and reminder.");
    if (date.getYear() < 1 || date.getYear() > 9999 || (series && !date.equals(occurrence)))
      throw new IllegalArgumentException("Choose This date to reschedule one occurrence.");

    JSONObject original = db.records.get(id);
    String key = id + "@" + occurrence;
    JSONObject flag = db.flags.get(key);
    if (original == null
        || original.optLong("rev") != revision
        || original.optBoolean("deleted")
        || (flag != null && flag.optBoolean("skip")))
      throw new IllegalArgumentException("This task changed. Close and reopen it before editing.");
    if (!changed(original)) return false;

    SharedPreferences.Editor editor = db.p.edit();
    JSONObject item = new JSONObject(original.toString());
    item.put("name", name)
        .put("description", description)
        .put("tag", tag)
        .put("p", priority)
        .put("start", start)
        .put("end", end)
        .put("alert", start < 0 ? -1 : reminder);
    if (following) {
      if (!recurring || !date.equals(occurrence))
        throw new IllegalArgumentException("Save date changes separately.");
      for (JSONObject row : SeriesSplit.following(original, item, occurrence, db.flags.values()))
        queue(db, editor, row);
      editor.apply();
      return true;
    }
    if (!recurring || !series) item.put("d", date.toString());
    if (recurring && !series) {
      // Exactly one exception. Keep the original schedule and all other dates intact.
      queue(db, editor, state(key, false, true));
      item.put("id", UUID.randomUUID().toString()).put("r", 0);
      for (String field : new String[] {"until", "count", "custom"}) item.remove(field);
    }
    boolean done = flag != null && flag.optBoolean("done");
    if (recurring && !series && done)
      queue(db, editor, state(item.getString("id") + "@" + date, true, false));
    if (!recurring && !date.equals(occurrence)) {
      if (done) queue(db, editor, state(key, false, false));
      if (done || db.flags.containsKey(id + "@" + date))
        queue(db, editor, state(id + "@" + date, done, false));
    }
    queue(db, editor, item);
    editor.apply();
    return true;
  }
}
