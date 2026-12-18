package app.orbit.widget;

import java.time.*;
import java.util.function.Predicate;

final class AlertTimes {
  static class Hit {
    final Task task;
    final LocalDate day;
    final long at;

    Hit(Task t, LocalDate d, long when) {
      task = t;
      day = d;
      at = when;
    }

    String key() {
      return task.key(day) + "/" + at;
    }
  }

  static Hit next(Task t, long after, ZoneId zone, Predicate<LocalDate> active) {
    if (t.start < 0 || t.alert < 0 || t.date == null) return null;
    LocalDate first = Instant.ofEpochMilli(after).atZone(zone).toLocalDate();
    if (first.isBefore(t.date)) first = t.date;
    if (t.repeat.equals("Once") && first.isAfter(t.date)) return null;
    for (int n = 0; n < 400; n++) {
      LocalDate d = first.plusDays(n);
      if (t.on(d)) {
        long at =
            d.atTime(t.start / 60, t.start % 60).atZone(zone).toInstant().toEpochMilli()
                - 60000L * t.alert;
        if (at > after && active.test(d)) return new Hit(t, d, at);
      }
      if (t.repeat.equals("Once")) break;
    }
    return null;
  }
}
