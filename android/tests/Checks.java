package app.orbit.widget;

import java.time.*;

public class Checks {
  static int count = 0;

  static void check(boolean value) {
    count++;
    if (!value) throw new AssertionError("case " + count);
  }

  public static void main(String[] args) throws Exception {
    LocalDate d = LocalDate.of(2026, 12, 18);
    Task t = Task.parse("Gym tomorrow 8-10am", d);
    check(
        t.start == 480
            && t.mins == 120
            && t.name.equals("Gym")
            && t.date.equals(LocalDate.now().plusDays(1)));
    t = Task.parse("Study every Monday 14:00 for 2h #uni p2", d);
    check(t.name.equals("Study") && t.tag.equals("uni") && t.priority == 2);
    check(t.start == 840 && t.mins == 120 && t.date.getDayOfWeek() == DayOfWeek.MONDAY);
    check(t.on(t.date.plusDays(7)) && !t.on(t.date.plusDays(1)) && !t.on(t.date.minusDays(7)));
    t = Task.parse("Work every mon wed fri 16-20", d);
    check(t.on(d) && !t.on(d.plusDays(1)) && t.on(d.plusDays(3)) && t.on(d.plusDays(5)));
    check(t.start == 960 && t.mins == 240);
    t = Task.parse("Gym every 2 days 8am", d);
    check(t.on(d.plusDays(2)) && !t.on(d.plusDays(3)));
    t = Task.parse("Bills monthly", LocalDate.of(2028, 1, 31));
    check(t.on(LocalDate.of(2028, 2, 29)) && t.on(LocalDate.of(2028, 3, 31)));
    check(Task.parse("Lunch 1-3pm", d).start == 780);
    check(Task.parse("Noon 12pm", d).start == 720 && Task.parse("Midnight 12am", d).start == 0);
    check(Task.parse("Call mom", null).on(null));
    check(t.description.isEmpty());
    t.description = "Warm up\n3 sets × 10";
    check(new Task(t.json()).description.equals(t.description));
    check(new Task(t.json()).json().toString().equals(t.json().toString()));
    check(Task.parse("Study 2027-01-15 17:30 for 90m", d).mins == 90);
    for (String s : new String[] {"X 25:00", "X 17:00-14:00", "X 12:89", "X 23:00 for 2h"}) {
      try {
        Task.parse(s, d);
        check(false);
      } catch (IllegalArgumentException ok) {
        check(true);
      }
    }
    System.out.println(count + " checks passed");
  }
}
