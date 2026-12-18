package app.orbit.widget;

import java.time.*;

public class AlertChecks {
  static final ZoneId zone = ZoneId.of("Europe/Berlin");

  static long ms(String iso) {
    return LocalDateTime.parse(iso).atZone(zone).toInstant().toEpochMilli();
  }

  static int checks = 0;

  static void check(boolean b) {
    if (!b) throw new AssertionError("case " + checks);
    checks++;
  }

  public static void main(String[] args) {
    Task t = new Task(LocalDate.parse("2026-12-25"));
    t.start = 720;
    t.alert = 10;
    long now = ms("2026-12-18T12:00");
    check(AlertTimes.next(t, now, zone, d -> true).at == ms("2026-12-25T11:50"));
    check(AlertTimes.next(t, now, zone, d -> false) == null);
    check(AlertTimes.next(t, ms("2026-12-25T11:50"), zone, d -> true) == null);
    t.alert = -1;
    check(AlertTimes.next(t, now, zone, d -> true) == null);
    t.alert = 1440;
    check(AlertTimes.next(t, now, zone, d -> true).at == ms("2026-12-24T12:00"));
    t.repeat = "Weekly";
    t.alert = 0;
    check(AlertTimes.next(t, now, zone, d -> !d.equals(t.date)).at == ms("2027-01-01T12:00"));
    t.start = -1;
    check(AlertTimes.next(t, now, zone, d -> true) == null);
    t.start = 0;
    t.alert = 15;
    t.repeat = "Daily";
    check(AlertTimes.next(t, ms("2026-12-26T12:00"), zone, d -> true).at == ms("2026-12-26T23:45"));
    t.start = 540;
    t.alert = 10;
    check(AlertTimes.next(t, ms("2027-03-27T18:00"), zone, d -> true).at == ms("2027-03-28T08:50"));
    System.out.println(checks + " reminder checks passed");
  }
}
