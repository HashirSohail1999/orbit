package app.orbit.widget;

import java.time.*;
import java.util.*;
import java.util.regex.*;
import org.json.*;

class Task {
  String id = UUID.randomUUID().toString(), name = "", tag = "", repeat = "Once";
  LocalDate date;
  int start = -1, mins = 60, priority = 4, alert = -1;
  boolean remote = false;
  static final String[] rules = {
    "Once", "Daily", "Weekdays", "Weekly", "Every 2 days", "Monthly", "Mon Wed Fri", "Tue Thu"
  };

  Task(LocalDate d) {
    date = d;
  }

  Task(JSONObject o) throws JSONException {
    id = o.getString("id");
    name = o.getString("name");
    tag = o.optString("tag");
    date = o.getString("date").isEmpty() ? null : LocalDate.parse(o.getString("date"));
    start = o.getInt("start");
    mins = o.getInt("mins");
    priority = o.getInt("priority");
    repeat = o.getString("repeat");
    alert = o.optInt("alert", -1);
  }

  JSONObject json() throws JSONException {
    return new JSONObject()
        .put("id", id)
        .put("name", name)
        .put("tag", tag)
        .put("date", date == null ? "" : date.toString())
        .put("start", start)
        .put("mins", mins)
        .put("priority", priority)
        .put("repeat", repeat)
        .put("alert", alert);
  }

  boolean on(LocalDate d) {
    if (date == null || d == null) return date == d;
    if (d.isBefore(date)) return false;
    int w = d.getDayOfWeek().getValue();
    switch (repeat) {
      case "Daily":
        return true;
      case "Weekdays":
        return w <= 5;
      case "Weekly":
        return date.getDayOfWeek() == d.getDayOfWeek();
      case "Every 2 days":
        return (d.toEpochDay() - date.toEpochDay()) % 2 == 0;
      case "Monthly":
        return d.getDayOfMonth() == Math.min(date.getDayOfMonth(), d.lengthOfMonth());
      case "Mon Wed Fri":
        return w == 1 || w == 3 || w == 5;
      case "Tue Thu":
        return w == 2 || w == 4;
      default:
        return d.equals(date);
    }
  }

  String key(LocalDate d) {
    return id + "@" + d;
  }

  static String clock(int m) {
    return String.format(Locale.US, "%02d:%02d", m / 60, m % 60);
  }

  static int time(String s) {
    String[] p = s.replaceAll("(?i)[ap]m", "").split(":");
    int h = Integer.parseInt(p[0]), m = p.length == 2 ? Integer.parseInt(p[1]) : 0;
    if (s.endsWith("m")) {
      if (h < 1 || h > 12) throw new IllegalArgumentException();
      h = h % 12 + (s.endsWith("pm") ? 12 : 0);
    }
    if (h > 23 || m > 59) throw new IllegalArgumentException();
    return h * 60 + m;
  }

  static Matcher find(String s, String pattern) {
    return Pattern.compile("(?i)(?<!\\S)" + pattern + "(?=\\s|$)").matcher(s);
  }

  static Task parse(String s, LocalDate base) {
    Task t = new Task(base);
    Matcher m = find(s, "#([\\p{L}\\d_-]+)");
    if (m.find()) {
      t.tag = m.group(1);
      s = m.replaceFirst("");
    }
    m = find(s, "p([1-4])");
    if (m.find()) {
      t.priority = Integer.parseInt(m.group(1));
      s = m.replaceFirst("");
    }
    m =
        find(
            s,
            "(every 2 days|every mon wed fri|every tue thu|every"
                + " day|daily|weekdays|weekly|monthly)");
    if (m.find()) {
      String a = m.group().toLowerCase(Locale.US);
      t.repeat =
          rules[
              a.contains("2")
                  ? 4
                  : a.contains("fri")
                      ? 6
                      : a.contains("thu")
                          ? 7
                          : a.equals("monthly")
                              ? 5
                              : a.equals("weekly") ? 3 : a.equals("weekdays") ? 2 : 1];
      s = m.replaceFirst("");
    }
    m =
        find(
            s,
            "(every"
                + " )?(today|tomorrow|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|\\d{4}-\\d{2}-\\d{2})");
    if (m.find()) {
      String a = m.group(2).toLowerCase(Locale.US);
      LocalDate now = LocalDate.now();
      if (a.equals("today")) t.date = now;
      else if (a.equals("tomorrow")) t.date = now.plusDays(1);
      else if (a.contains("-")) t.date = LocalDate.parse(a);
      else {
        int w = "montuewedthufrisatsun".indexOf(a.substring(0, 3)) / 3 + 1;
        t.date = now.plusDays((7 + w - now.getDayOfWeek().getValue()) % 7);
        if (m.group(1) != null) t.repeat = "Weekly";
      }
      s = m.replaceFirst("");
    }
    m = find(s, "(?:for )?(\\d{1,4})(h|hr|hours?|m|min|minutes?)");
    if (m.find()) {
      t.mins =
          Integer.parseInt(m.group(1))
              * (m.group(2).toLowerCase(Locale.US).startsWith("h") ? 60 : 1);
      s = m.replaceFirst("");
    }
    String part = "(\\d{1,2}(?::\\d\\d)?(?:am|pm)?)";
    m = find(s, "(?:at )?" + part + "\\s*[-–]\\s*" + part);
    if (m.find()) {
      String a = m.group(1).toLowerCase(Locale.US), b = m.group(2).toLowerCase(Locale.US);
      int end = time(b);
      if (!a.endsWith("m") && b.endsWith("pm") && time(a) < 720 && time(a) + 720 < end) a += "pm";
      t.start = time(a);
      t.mins = end - t.start;
      s = m.replaceFirst("");
    } else {
      m = find(s, "(?:at )?(\\d{1,2}:\\d\\d(?:am|pm)?|\\d{1,2}(?:am|pm)|(?<=at )\\d{1,2})");
      if (m.find()) {
        t.start = time(m.group(1).toLowerCase(Locale.US));
        s = m.replaceFirst("");
      }
    }
    if (t.mins <= 0 || t.mins > 1440 || t.start + t.mins > 1440)
      throw new IllegalArgumentException();
    if (t.date == null && (t.start >= 0 || !t.repeat.equals("Once"))) t.date = LocalDate.now();
    t.name = s.trim().replaceAll("\\s+", " ");
    return t;
  }
}
