package app.orbit.widget;

import android.content.SharedPreferences;
import java.time.LocalDate;

final class Navigation {
  static final int DAY = 10, WEEK = 11, MONTH = 12;
  final LocalDate today;
  LocalDate base, date;
  int mode, offset;
  boolean bubbles, grid;

  Navigation(SharedPreferences p, String key, LocalDate now) {
    today = now;
    mode = p.getInt(key, 0);
    offset = p.getInt(key + "o", 0);
    base = LocalDate.ofEpochDay(p.getLong(key + "base", now.toEpochDay()));
    date = Board.selected(base, mode, offset);
    bubbles = p.getBoolean(key + "b", false);
    grid = p.getBoolean(key + "g", false);
  }

  void move(int op) {
    switch (op) {
      case DAY: case WEEK: case MONTH:
        if (mode == op - DAY) return;
        mode = op - DAY;
        base = date;
        offset = 0;
        break;
      case 4:
        base = today;
        offset = 0;
        break;
      case 5: bubbles = !bubbles; break;
      case 6: grid = !grid; break;
      case -1: case 1: offset += op; break;
      default: return;
    }
    date = Board.selected(base, mode, offset);
    if (date.equals(today)) { base = today; offset = 0; }
  }

  void save(SharedPreferences p, String key) {
    SharedPreferences.Editor e = p.edit().putInt(key, mode).putInt(key+"o", offset)
        .putBoolean(key+"b", bubbles).putBoolean(key+"g", grid);
    if (date.equals(today)) e.remove(key+"base");
    else e.putLong(key+"base", base.toEpochDay());
    e.apply();
  }
}
