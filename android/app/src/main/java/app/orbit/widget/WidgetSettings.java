package app.orbit.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Switch;
import java.time.LocalDate;

/** Preferences belong to one home screen widget, even if several are installed. */
public final class WidgetSettings extends Activity {
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    int id = getIntent().getIntExtra("id", -1);
    AppWidgetManager manager = AppWidgetManager.getInstance(this);
    if (id <= 0 || manager.getAppWidgetInfo(id) == null) {
      finish();
      return;
    }
    setTitle("Widget settings");
    setFinishOnTouchOutside(true);
    SharedPreferences p = getSharedPreferences("widget", 0);
    Navigation nav = new Navigation(p, "agenda" + id, LocalDate.now());
    LinearLayout panel = new LinearLayout(this);
    panel.setOrientation(LinearLayout.VERTICAL);
    int pad = Math.round(20 * getResources().getDisplayMetrics().density);
    panel.setPadding(pad, pad / 2, pad, pad / 2);
    panel.setMinimumWidth(pad * 14);
    option(panel, "Calendar grid (week & month)", nav.grid, id, 6);
    option(panel, "Colored task backgrounds", nav.bubbles, id, 5);
    Button sync = new Button(this);
    sync.setAllCaps(false);
    long last = p.getLong("sync", 0);
    sync.setText(p.getBoolean("error", false) ? "Sync failed · Retry" : last == 0 ? "Sync now"
        : "Sync now · Last " + android.text.format.DateFormat.format("d MMM, HH:mm", last));
    sync.setOnClickListener(v -> {
      sendBroadcast(new Intent(this, Board.class).setAction("orbit.refresh"));
      finish();
    });
    panel.addView(sync, -1, -2);
    Button close = new Button(this);
    close.setText("Done");
    close.setTextColor(Board.lime);
    close.setOnClickListener(v -> finish());
    panel.addView(close, -1, -2);
    android.widget.ScrollView scroll = new android.widget.ScrollView(this);
    scroll.addView(panel);
    setContentView(scroll);
  }

  private void option(LinearLayout panel, String text, boolean checked, int id, int op) {
    Switch control = new Switch(this);
    control.setText(text);
    control.setSwitchPadding(24);
    control.setChecked(checked);
    control.setMinHeight(Math.round(52 * getResources().getDisplayMetrics().density));
    control.setOnCheckedChangeListener((button, enabled) ->
        new Board().render(this, AppWidgetManager.getInstance(this), id, op));
    panel.addView(control, -1, -2);
  }
}
