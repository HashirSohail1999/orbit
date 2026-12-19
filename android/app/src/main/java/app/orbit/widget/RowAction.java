package app.orbit.widget;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;

// A collection widget shares one PendingIntent template across all row controls.
// Route the two explicit actions without opening a WebView for a checkmark.
public final class RowAction extends Activity {
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    try {
      Intent row = getIntent();
      String task = row.getStringExtra("task"), date = row.getStringExtra("date");
      if (state != null || task == null || !task.matches("[a-f0-9-]{36}") || date == null) return;
      LocalDate.parse(date);
      String action = row.getStringExtra("action");
      if ("edit".equals(action)) {
        startActivity(new Intent(this, Main.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra("mode", 0).putExtra("task", task).putExtra("date", date));
      } else if ("tick".equals(action) && row.hasExtra("desired")) {
        sendBroadcast(new Intent(this, Board.class).setAction("orbit.tick")
            .putExtra("task", task).putExtra("date", date)
            .putExtra("desired", row.getBooleanExtra("desired", false)));
      }
    } catch (DateTimeParseException ignored) {
      // Ignore outdated or invalid launcher data.
    } finally {
      finish();
    }
  }
}
