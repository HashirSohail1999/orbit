package app.orbit.widget;

import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.provider.CalendarContract.*;
import android.widget.Toast;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.json.*;

class Importer {
  static void note(Main a, String s) {
    Toast.makeText(a, s, Toast.LENGTH_LONG).show();
  }

  static void pick(Main a) {
    ArrayList<String> names = new ArrayList<>();
    ArrayList<Long> ids = new ArrayList<>();
    try (Cursor c =
        a.getContentResolver()
            .query(
                Calendars.CONTENT_URI,
                new String[] {"_id", "calendar_displayName", "account_name"},
                null,
                null,
                null)) {
      while (c != null && c.moveToNext()) {
        names.add(c.getString(1) + " · " + c.getString(2));
        ids.add(c.getLong(0));
      }
    } catch (Exception e) {
      note(a, "No calendar access");
      return;
    }
    if (ids.isEmpty()) {
      note(a, "No calendars synced to this phone");
      return;
    }
    new AlertDialog.Builder(a)
        .setTitle("Choose one calendar")
        .setItems(names.toArray(new String[0]), (d, n) -> load(a, ids.get(n)))
        .setNegativeButton("Cancel", null)
        .show();
  }

  static void load(Main a, long calendar) {
    SharedPreferences p = a.getSharedPreferences("widget", 0);
    Sync.queue.execute(
        () -> {
          try {
            Set<String> seen = new HashSet<>();
            JSONArray existing =
                new JSONObject(p.getString("cache", "{\"records\":[]}")).getJSONArray("records");
            for (int n = 0; n < existing.length(); n++)
              seen.add(existing.getJSONObject(n).getString("id"));
            ArrayList<String> labels = new ArrayList<>();
            ArrayList<JSONObject> rows = new ArrayList<>();
            LocalDate from = LocalDate.now(), until = from.plusDays(31);
            android.net.Uri.Builder u = Instances.CONTENT_URI.buildUpon();
            ContentUris.appendId(
                u,
                from.minusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli());
            ContentUris.appendId(
                u,
                until.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli());
            try (Cursor c =
                a.getContentResolver()
                    .query(
                        u.build(),
                        new String[] {"event_id", "title", "begin", "end", "allDay"},
                        "calendar_id=? AND (eventStatus IS NULL OR eventStatus!=2)",
                        new String[] {"" + calendar},
                        "begin ASC")) {
              while (c != null && c.moveToNext()) {
                boolean all = c.getInt(4) != 0;
                ZoneId z = all ? ZoneOffset.UTC : ZoneId.systemDefault();
                ZonedDateTime begin = Instant.ofEpochMilli(c.getLong(2)).atZone(z),
                    end = Instant.ofEpochMilli(c.getLong(3)).atZone(z);
                LocalDate d = begin.toLocalDate();
                if (d.isBefore(from)
                    || !d.isBefore(until)
                    || end.minusNanos(1).toLocalDate().isAfter(d)) continue;
                int start = all ? -1 : begin.toLocalTime().toSecondOfDay() / 60;
                int finish =
                    all
                        ? -1
                        : end.toLocalDate().equals(d)
                            ? end.toLocalTime().toSecondOfDay() / 60
                            : 1440;
                if (!all && finish <= start) continue;
                String name = c.isNull(1) ? "Event" : c.getString(1).trim();
                if (name.isEmpty() || name.length() > 500) continue;
                String id =
                    UUID.nameUUIDFromBytes(
                            ("calendar/" + calendar + "/" + c.getLong(0) + "/" + c.getLong(2))
                                .getBytes(StandardCharsets.UTF_8))
                        .toString();
                if (seen.contains(id) || p.contains("out:" + id)) continue;
                labels.add(
                    Board.fmt(d, "d MMM")
                        + "  "
                        + (all ? "All day" : Task.clock(start) + "–" + Task.clock(finish))
                        + "\n"
                        + name);
                rows.add(
                    new JSONObject()
                        .put("id", id)
                        .put("d", d.toString())
                        .put("name", name)
                        .put("start", start)
                        .put("end", finish)
                        .put("r", 0)
                        .put("p", 4)
                        .put("tag", "calendar"));
              }
            }
            Sync.ui.post(
                () -> {
                  if (a.isDestroyed() || a.isFinishing()) return;
                  if (rows.isEmpty()) {
                    note(a, "No new single-day events in the next 31 days");
                    return;
                  }
                  boolean[] checks = new boolean[rows.size()];
                  new AlertDialog.Builder(a)
                      .setTitle("Copy selected events to Orbit")
                      .setMultiChoiceItems(
                          labels.toArray(new String[0]), checks, (v, k, on) -> checks[k] = on)
                      .setPositiveButton(
                          "Copy to cloud",
                          (v, n) -> {
                            int count = 0;
                            SharedPreferences.Editor editor = p.edit();
                            for (int k = 0; k < checks.length; k++)
                              if (checks[k]) {
                                JSONObject task = rows.get(k);
                                try {
                                  task.put("rev", System.currentTimeMillis() * 1024L);
                                  editor.putString("out:" + task.getString("id"), task.toString());
                                  count++;
                                } catch (Exception ignored) {
                                }
                              }
                            if (count > 50) {
                              note(a, "Select at most 50 events");
                              return;
                            }
                            if (count > 0) {
                              editor.apply();
                              note(
                                  a, "Queued " + count + " tasks. Refresh the planner after sync.");
                              a.refresh();
                            }
                          })
                      .setNegativeButton("Cancel", null)
                      .show();
                });
          } catch (Exception e) {
            Sync.ui.post(() -> note(a, "Could not load calendar events"));
          }
        });
  }
}
