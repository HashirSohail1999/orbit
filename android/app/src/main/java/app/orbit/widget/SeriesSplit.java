package app.orbit.widget;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/** Native counterpart of OrbitRepeat.following. Both parts use the existing sync format. */
final class SeriesSplit {
  static List<JSONObject> following(
      JSONObject original, JSONObject edited, LocalDate cut, Collection<JSONObject> flags)
      throws JSONException {
    List<JSONObject> rows = new ArrayList<>();
    rows.add(edited);
    LocalDate first = LocalDate.parse(original.getString("d"));
    if (first.equals(cut)) return rows;
    if (cut.isBefore(first)) throw new IllegalArgumentException("Invalid occurrence.");
    JSONObject before = new JSONObject(original.toString());
    String prefix = original.getString("id") + "@";
    String next = UUID.randomUUID().toString();
    before.put("until", cut.minusDays(1).toString());
    edited.put("id", next).put("d", cut.toString());
    rows.add(before);

    if (original.has("count")) {
      Task rule = new Task(first);
      rule.custom = original.getJSONObject("custom");
      int total = original.getInt("count");
      int count = 0;
      LocalDate last = null;
      // Only scan candidate periods even for sparse, multi-year intervals.
      int interval = rule.custom.getInt("interval");
      String unit = rule.custom.getString("unit");
      LocalDate day = first;
      while (day.isBefore(cut) && count < total) {
        if (rule.customOn(day)) {
          count++;
          last = day;
        }
        switch (unit) {
          case "day":
            day = day.plusDays(interval);
            break;
          case "week":
            day = day.getDayOfWeek().getValue() == 7
                ? day.plusWeeks(interval - 1).plusDays(1) : day.plusDays(1);
            break;
          default:
            int step = unit.equals("year") ? interval * 12 : interval;
            day = day.getDayOfMonth() == day.lengthOfMonth()
                ? day.withDayOfMonth(1).plusMonths(step) : day.plusDays(1);
        }
      }
      if (last == null || count >= total)
        throw new IllegalArgumentException("Refresh the widget and try again.");
      before.put("count", count).put("until", last.toString());
      edited.put("count", total - count);
    }

    int r = original.getInt("r");
    int step = r == 5 ? 1 : r == 9 ? 3 : r == 10 ? 12 : 0;
    // Keep an end-of-month anchor, e.g. a Jan 31 series edited on Feb 28.
    LocalDate anchor = cut;
    while (step > 0 && anchor.getDayOfMonth() != first.getDayOfMonth() && anchor.isAfter(first)) {
      anchor = anchor.withDayOfMonth(1).minusMonths(step);
      anchor = anchor.withDayOfMonth(Math.min(first.getDayOfMonth(), anchor.lengthOfMonth()));
      edited.put("d", anchor.toString());
      rows.add(new JSONObject().put("id", next + "@" + anchor).put("skip", true).put("done", false));
    }
    String end = original.optString("until");
    for (JSONObject flag : flags) {
      String key = flag.getString("id");
      if (!key.startsWith(prefix) || !(flag.optBoolean("done") || flag.optBoolean("skip"))) continue;
      String d = key.substring(prefix.length());
      if (d.compareTo(cut.toString()) >= 0 && (end.isEmpty() || d.compareTo(end) <= 0))
        rows.add(new JSONObject(flag.toString()).put("id", next + "@" + d));
    }
    return rows;
  }
}
