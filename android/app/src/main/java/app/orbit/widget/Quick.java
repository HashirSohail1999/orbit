package app.orbit.widget;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public class Quick extends AppWidgetProvider {
  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.add);
    v.setOnClickPendingIntent(
        R.id.quick,
        PendingIntent.getActivity(
            c,
            -1,
            new Intent(c, Main.class)
                .putExtra("add", true)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    m.updateAppWidget(ids, v);
  }
}
