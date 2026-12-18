package app.orbit.widget;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

public class Board extends AppWidgetProvider {
  static final int lime = 0xffbef77f, white = 0xffeeeeee, muted = 0xffa0a5aa, dim = 0xff26282b;

  static final List<String> shades = Arrays.asList("sky", "violet", "coral", "gold", "aqua", "peach", "green", "rose", "iris", "pink", "slate");
  static final int[] inks = {0xff82bdff, 0xffc19aff, 0xffff897b, 0xffffd071, 0xff58ddcf, 0xffffa86f, 0xff8ce3a2, 0xffff90b7, 0xff999fff, 0xffef9bee, 0xffa8b8ce};
  static final int[] order = {8, 9, 7, 1, 2, 3, 4, 5, 6, 0};
  static final java.util.regex.Pattern[] keywords = {
    java.util.regex.Pattern.compile("(^|[^a-z])(?:pay\\b|fees|tax|invoice|rent|payment|rechnung|anmudling|anmeldung|bills)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:birthday|bday|geburtstag|anniversary|party)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:exam|test \\d|quiz|deadline|paper|klausur|pr\u00fcfung|submission|register|abgabe)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:preprep|prep|study|homework|h\\.?w\\b|exercise|review|catchup|notes|revision|lernen|hausaufgabe|assignment)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:gym|workout|fitness|dead\\s*lift|back\\s*day|chest day|arm day|leg day|cardio|training|running|sport|cycling)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:wake\\s*up|alarm|morning|aufstehen|breakfast|sleep)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:vitamin|asphagol|psyllium|tablet|medicine|doctor|health|arzt|supplement)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:wash|laundry|clean|supplies|lidl|shop|grocer|chores|clothes|w\u00e4sche|einkauf|home\\b)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:call|family|friends|ghar|personal|anrufen|meeting|meetup)"),
    java.util.regex.Pattern.compile("(^|[^a-z])(?:class|lecture|seminar|university|uni|vorlesung|lab|mathematical methods|german a|zhg|computing at scale|data mining|languages of artificial|continuous optimization)")
  };

  static int color(Task t) {
    int selected = shades.indexOf(t.color);
    if (selected >= 0) return inks[selected];
    String tag = t.tag.trim().toLowerCase(Locale.ROOT);
    boolean useTag = !tag.isEmpty() && !tag.equals("google calendar") && !tag.equals("google tasks");
    String text = useTag ? tag : t.name.toLowerCase(Locale.ROOT);
    for (int i=0;i<keywords.length;i++) if (keywords[i].matcher(text).find()) return inks[order[i]];
    return inks[useTag ? (int)((tag.hashCode() & 0xffffffffL) % 10) : 10];
  }

  static String fmt(LocalDate d, String s) {
    return d.format(DateTimeFormatter.ofPattern(s, Locale.ENGLISH));
  }

  static LocalDate first(LocalDate d, boolean month) {
    LocalDate a = month ? d.withDayOfMonth(1) : d;
    return a.minusDays(a.getDayOfWeek().getValue() - 1);
  }

  static String label(LocalDate d, boolean month) {
    LocalDate a = first(d, false), b = a.plusDays(6);
    return month
        ? fmt(d, "MMM yyyy")
        : fmt(a, a.getMonth() == b.getMonth() ? "d" : "MMM d") + "–" + fmt(b, "d MMM");
  }

  static class Art {
    Canvas c;
    Paint p = new Paint(3);

    void txt(String s, float x, float y, float size, int color, float width) {
      p.setTextSize(size);
      p.setColor(color);
      int n = p.breakText(s, true, Math.max(1, width), null);
      c.drawText(s.substring(0, n), x, y, p);
    }

    void rect(float x, float y, float w, float h, int col, float r) {
      p.setColor(col);
      c.drawRoundRect(x, y, x + w, y + h, r, r, p);
    }

    Bitmap draw(Store db, LocalDate d, boolean month, int w, int h) {
      Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
      c = new Canvas(b);
      c.scale(w / 700f, h / 600f);
      LocalDate a = first(d, month), now = LocalDate.now();
      float col = month ? 100 : 94, left = 700 - 7 * col;
      int lo = 7, hi = 21;
      if (!month)
        for (int i = 0; i < 7; i++)
          for (Task t : db.day(a.plusDays(i)))
            if (t.start >= 0) {
              lo = Math.min(lo, t.start / 60);
              hi = Math.max(hi, (t.start + t.mins + 59) / 60);
            }
      float hour = 490f / (hi - lo);
      if (!month)
        for (int i = lo; i <= hi; i++) {
          float y = 92 + (i - lo) * hour;
          rect(left, y, 658, 1, dim, 0);
          if ((i - lo) % 2 == 0) txt("" + i, 6, y + 5, 18, muted, 34);
        }
      for (int i = 0; i < (month ? 42 : 7); i++) {
        LocalDate day = a.plusDays(i);
        boolean sel = day.equals(d), today = day.equals(now);
        float x = left + (i % 7) * col, y = month ? 36 + 94 * (i / 7) : 32;
        if (i < 7) txt(fmt(day, "EEE").toUpperCase(Locale.US), x + 14, 24, 18, muted, col - 12);
        if (month) rect(x + 1, y, col - 3, 91, sel ? 0xff253223 : 0xff121416, 9);
        else rect(x, y, 1, 560, dim, 0);
        if (today) rect(x + 5, y + 2, 37, 29, lime, 14);
        txt(
            "" + day.getDayOfMonth(),
            x + 11,
            y + 24,
            22,
            today
                ? Color.BLACK
                : sel ? lime : month && day.getMonth() != d.getMonth() ? 0xff74777c : white,
            col - 10);
        ArrayList<Task> tasks = db.day(day);
        int line = 0;
        ArrayList<Task> blocks = new ArrayList<>();
        for (Task t : tasks) {
          int co = db.done(t, day) ? 0xff727575 : color(t);
          if (month || t.start < 0) {
            int max = month ? 3 : 1;
            if (line >= max) continue;
            int remaining = tasks.size() - line;
            if (!month) {
              remaining = 0;
              for (Task u : tasks) if (u.start < 0) remaining++;
            }
            String name = line == max - 1 && remaining > 1 ? "+" + remaining + " more" : t.name;
            txt(name, x + 6, y + 46 + line * 20, 18, co, col - 10);
            line++;
          } else blocks.add(t);
        }
        for (int k = 0; k < blocks.size(); ) {
          int j = k, end = 0;
          while (j < blocks.size() && (j == k || blocks.get(j).start < end)) {
            Task t = blocks.get(j++);
            end = Math.max(end, t.start + t.mins);
          }
          float width = (col - 4) / (j - k);
          for (int l = k; l < j; l++) {
            Task t = blocks.get(l);
            float top = 92 + (t.start / 60f - lo) * hour,
                height = Math.max(5, t.mins * hour / 60 - 1),
                xx = x + 2 + (l - k) * width;
            int co = db.done(t, day) ? 0xff707070 : color(t);
            rect(xx, top, width - 1, height, co, 5);
            if (height >= 14)
              txt(
                  t.name,
                  xx + 3,
                  top + Math.min(18, height - 2),
                  Math.min(17, height - 3),
                  Color.BLACK,
                  width - 5);
            if (height >= 37)
              txt(Task.clock(t.start), xx + 3, top + 34, 14, Color.BLACK, width - 4);
          }
          k = j;
        }
      }
      return b;
    }
  }

  static void refresh(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (int id : m.getAppWidgetIds(new ComponentName(c, Board.class)))
      new Board().render(c, m, id, 0);
  }

  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    for (int id : ids) render(c, m, id, 0);
    request(c);
  }

  public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
    render(c, m, id, 0);
  }

  void request(Context c) {
    PendingResult result = goAsync();
    Sync.run(
        c,
        () -> {
          if (result != null) result.finish();
        });
  }

  public void onReceive(Context c, Intent i) {
    if ("orbit.refresh".equals(i.getAction()) || "orbit.tick".equals(i.getAction())) {
      if ("orbit.tick".equals(i.getAction())) {
        new Store(c).toggle(i.getStringExtra("task"), LocalDate.parse(i.getStringExtra("date")));
        refresh(c);
        Alerts.schedule(c);
      }
      request(c);
      return;
    }
    if ("orbit.widget".equals(i.getAction()))
      render(c, AppWidgetManager.getInstance(c), i.getIntExtra("id", -1), i.getIntExtra("op", 0));
    else super.onReceive(c, i);
  }

  void render(Context c, AppWidgetManager m, int id, int op) {
    Store db = new Store(c);
    String key = "widget" + id;
    int view = db.p.getInt(key, 1);
    int offset = db.p.getInt(key + "o", 0);
    if (op == 3) {
      view = (view + 1) % 3;
      offset = 0;
    } else if (op == 4) offset = 0;
    else offset += op;
    db.p.edit().putInt(key, view).putInt(key + "o", offset).apply();
    boolean month = view == 2;
    LocalDate now = LocalDate.now(),
        d =
            month
                ? now.plusMonths(offset)
                : view == 0 ? now.plusDays(offset) : now.plusWeeks(offset);
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.board);
    v.setTextViewText(R.id.title, view == 0 ? fmt(d, "EEE d MMM") : label(d, month));
    v.setTextViewText(R.id.mode, month ? "Day" : view == 0 ? "Week" : "Month");
    int[] ids = {R.id.prev, R.id.next, R.id.mode, R.id.title, R.id.grid, R.id.add},
        actions = {-1, 1, 3, 4};
    for (int n = 0; n < 6; n++) {
      int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
      PendingIntent pi =
          n < 4
              ? PendingIntent.getBroadcast(
                  c,
                  id * 10 + n,
                  new Intent(c, Board.class)
                      .setAction("orbit.widget")
                      .putExtra("id", id)
                      .putExtra("op", actions[n]),
                  flags)
              : PendingIntent.getActivity(
                  c,
                  id * 10 + n,
                  new Intent(c, Main.class)
                      .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                      .putExtra("date", d.toString())
                      .putExtra("mode", view)
                      .putExtra("add", n == 5),
                  flags);
      v.setOnClickPendingIntent(ids[n], pi);
    }
    android.util.DisplayMetrics dm = c.getResources().getDisplayMetrics();
    int w = Math.min(840, (int) Math.sqrt(dm.widthPixels * (double) dm.heightPixels));
    int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    v.setViewVisibility(R.id.grid, view == 0 ? 8 : 0);
    v.setViewVisibility(R.id.list, view == 0 ? 0 : 8);
    if (view != 0) v.setImageViewBitmap(R.id.grid, new Art().draw(db, d, month, w, w * 6 / 7));
    else {
      int[] rows = {R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4};
      ArrayList<Task> tasks = db.day(d);
      for (int n = 0; n < rows.length; n++) {
        int row = rows[n];
        if (n >= tasks.size() || n == 4 && tasks.size() > 5) {
          v.setTextViewText(
              row,
              n == 0
                  ? "No plans · Tap to open"
                  : n == 4 && tasks.size() > 5 ? "+" + (tasks.size() - 4) + " more →" : "");
          v.setOnClickPendingIntent(
              row,
              PendingIntent.getActivity(
                  c,
                  id * 10 + 4,
                  new Intent(c, Main.class).putExtra("mode", 0).putExtra("date", d.toString()),
                  flags));
        } else {
          Task t = tasks.get(n);
          boolean done = db.done(t, d);
          v.setTextViewText(
              row,
              (done ? "✓   " : "○   ")
                  + (t.start < 0
                      ? "All day"
                      : Task.clock(t.start) + "–" + Task.clock(t.start + t.mins))
                  + "   "
                  + t.name);
          v.setTextColor(row, done ? muted : color(t));
          Intent it =
              new Intent(c, Board.class)
                  .setAction("orbit.tick")
                  .putExtra("task", t.id)
                  .putExtra("date", d.toString());
          v.setOnClickPendingIntent(row, PendingIntent.getBroadcast(c, id * 10 + n, it, flags));
        }
      }
    }
    long last = db.p.getLong("sync", 0);
    String message =
        db.p.getBoolean("error", false)
            ? "Offline · Open Orbit to reconnect"
            : last == 0
                ? "Open Orbit to sign in"
                : "Updated "
                    + android.text.format.DateFormat.format("HH:mm", last)
                    + "   ·   ↻ Refresh";
    v.setTextViewText(R.id.status, message);
    v.setOnClickPendingIntent(
        R.id.status,
        PendingIntent.getBroadcast(
            c, id, new Intent(c, Board.class).setAction("orbit.refresh"), flags));
    m.updateAppWidget(id, v);
  }
}
