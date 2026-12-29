package app.orbit.widget;

import static app.orbit.widget.AlertTimes.*;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.time.*;
import java.util.*;

public class Alerts extends BroadcastReceiver {
  static final String CHANNEL = "orbit_reminders", RING = "app.orbit.widget.DUE";

  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("widget", 0);
  }

  static NotificationManager manager(Context c) {
    NotificationManager m = c.getSystemService(NotificationManager.class);
    m.createNotificationChannel(
        new NotificationChannel(CHANNEL, "Task reminders", NotificationManager.IMPORTANCE_HIGH));
    return m;
  }

  static boolean allowed(Context c) {
    NotificationManager m = manager(c);
    return m.areNotificationsEnabled() && m.getNotificationChannel(CHANNEL).getImportance() != 0;
  }

  static boolean exact(Context c) {
    return Build.VERSION.SDK_INT < 31
        || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
  }

  static PendingIntent alarm(Context c) {
    return PendingIntent.getBroadcast(
        c,
        40,
        new Intent(c, Alerts.class).setAction(RING),
        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  static void send(Context c, String key, String title, String body, LocalDate day) {
    Intent i =
        new Intent(c, Main.class)
            .setData(Uri.parse("orbit://day/" + day))
            .putExtra("mode", 0)
            .putExtra("date", day.toString())
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent open =
        PendingIntent.getActivity(
            c, 41, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    Notification n =
        new Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.remind)
            .setColor(Board.lime)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(open)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setAutoCancel(true)
            .build();
    try {
      manager(c).notify(key, 5, n);
    } catch (SecurityException ignored) {
    }
  }

  static void schedule(Context c) {
    SharedPreferences p = prefs(c);
    AlarmManager am = c.getSystemService(AlarmManager.class);
    PendingIntent pi = alarm(c);
    long now = System.currentTimeMillis();
    if (!p.getBoolean("alerts", false) || !allowed(c)) {
      am.cancel(pi);
      p.edit().remove("nextAlarm").apply();
      return;
    }
    Store s = new Store(c);
    ZoneId zone = ZoneId.systemDefault();
    long previous = p.getLong("nextAlarm", Long.MAX_VALUE);
    long after = previous <= now ? Math.max(now - 3600000, previous - 1) : now;
    long earliest = Long.MAX_VALUE;
    Set<String> fired = new HashSet<>(p.getStringSet("fired", Collections.emptySet()));
    fired.removeIf(k -> Long.parseLong(k.substring(k.lastIndexOf('/') + 1)) < now - 172800000L);
    for (Task t : s.tasks) {
      java.util.function.Predicate<LocalDate> active =
          d ->
              !s.done(t, d)
                  && (!s.flags.containsKey(t.key(d)) || !s.flags.get(t.key(d)).optBoolean("skip"));
      Hit hit = next(t, after, zone, active);
      if (hit != null && hit.at <= now) {
        if (fired.add(hit.key()))
          send(
              c,
              hit.key(),
              t.name,
              Board.fmt(hit.day, "EEE d MMM")
                  + " · "
                  + Task.clock(t.start)
                  + " – "
                  + Task.clock(t.start + t.mins),
              hit.day);
        hit = next(t, now, zone, active);
      }
      if (hit != null) earliest = Math.min(earliest, hit.at);
    }
    p.edit().putStringSet("fired", fired).putLong("nextAlarm", earliest).apply();
    if (earliest == Long.MAX_VALUE) {
      am.cancel(pi);
      return;
    }
    if (exact(c))
      try {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, earliest, pi);
        return;
      } catch (SecurityException ignored) {
      }
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, earliest, pi);
  }

  public void onReceive(Context c, Intent i) {
    schedule(c);
    if (!RING.equals(i.getAction())) {
      Pull.register(c);
      Board.refresh(c);
      if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) {
        android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(c);
        new Quick().onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, Quick.class)));
      }
    }
  }

  static void menu(Main c) {
    boolean enabled = prefs(c).getBoolean("alerts", false), ready = allowed(c);
    long at = prefs(c).getLong("nextAlarm", Long.MAX_VALUE);
    String next =
        at == Long.MAX_VALUE
            ? "No upcoming alert scheduled"
            : "Next alert · " + android.text.format.DateFormat.format("EEE d MMM, HH:mm", at);
    ArrayList<String> actions =
        new ArrayList<>(
            Arrays.asList(
                enabled ? "Turn off reminders" : "Turn on reminders",
                "Send test notification",
                "Notification settings"));
    if (!exact(c)) actions.add("Allow precise alarms");
    new AlertDialog.Builder(c)
        .setTitle("Orbit reminders")
        .setMessage(
            (ready ? (enabled ? "On" : "Off") : "Notifications blocked")
                + " · "
                + (exact(c) ? "Precise alarms" : "Approximate timing")
                + "\n"
                + next
                + "\n\nRefresh after changing tasks on PC. Only synced timed tasks can alert.")
        .setPositiveButton(
            "Options",
            (a, k) ->
                new AlertDialog.Builder(c)
                    .setTitle("Reminder options")
                    .setItems(
                        actions.toArray(new String[0]),
                        (dlg, n) -> {
                          if (n == 0) {
                            prefs(c).edit().putBoolean("alerts", !enabled).apply();
                            if (!enabled && !ready) {
                              ask(c);
                              return;
                            }
                            schedule(c);
                            c.refresh();
                          } else if (n == 1) {
                            if (!ready) {
                              ask(c);
                              return;
                            }
                            send(
                                c,
                                "test",
                                "Orbit test",
                                "Your phone can display task reminders.",
                                LocalDate.now());
                          } else if (n == 2) settings(c);
                          else
                            try {
                              c.startActivity(
                                  new Intent(
                                      Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                      Uri.parse("package:" + c.getPackageName())));
                            } catch (Exception e) {
                              settings(c);
                            }
                        })
                    .show())
        .setNegativeButton("Close", null)
        .show();
  }

  static void settings(Main a) {
    try {
      a.startActivity(
          new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
              .putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName()));
    } catch (Exception ignored) {
    }
  }

  static void ask(Main c) {
    if (Build.VERSION.SDK_INT >= 33
        && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0
        && !prefs(c).getBoolean("asked", false)) {
      prefs(c).edit().putBoolean("asked", true).apply();
      c.requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 29);
    } else settings(c);
  }
}
