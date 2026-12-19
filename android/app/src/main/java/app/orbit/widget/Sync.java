package app.orbit.widget;

import android.content.*;
import android.os.*;
import android.webkit.CookieManager;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.*;

class Sync {
  static String home(Context c) {
    return c.getSharedPreferences("widget", 0).getString("origin", "");
  }

  static final ExecutorService queue = Executors.newSingleThreadExecutor();
  static final Handler ui = new Handler(Looper.getMainLooper());

  static void run(Context c, Runnable callback) {
    Context app = c.getApplicationContext();
    String HOME = home(app);
    if (HOME.isEmpty()) {
      if (callback != null) callback.run();
      return;
    }
    String session = CookieManager.getInstance().getCookie(HOME + "api/tasks");
    queue.execute(
        () -> {
          SharedPreferences p = app.getSharedPreferences("widget", 0);
          HttpURLConnection h = null;
          try {
            if (session == null || session.isEmpty()) throw new IOException();
            h = (HttpURLConnection) new URL(HOME + "api/tasks").openConnection();
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(3500);
            h.setReadTimeout(4500);
            h.setRequestProperty("Cookie", session);
            h.setUseCaches(false);
            JSONArray send = new JSONArray();
            int bytes = 2;
            boolean more = false;
            for (java.util.Map.Entry<String, ?> entry : p.getAll().entrySet()) {
              if (!entry.getKey().startsWith("out:")) continue;
              String value = (String) entry.getValue();
              bytes += value.getBytes("UTF-8").length + 1;
              if (send.length() == 50 || bytes > 280000) {
                more = true;
                break;
              }
              send.put(new JSONObject(value));
            }
            final boolean continueSync = more && send.length() > 0;
            if (send.length() > 0) {
              h.setRequestMethod("POST");
              h.setDoOutput(true);
              h.setRequestProperty("X-Orbit", "1");
              h.setRequestProperty("Content-Type", "application/json");
              try (OutputStream s = h.getOutputStream()) {
                s.write(send.toString().getBytes("UTF-8"));
              }
            }
            if (h.getResponseCode() != 200
                || h.getContentType() == null
                || !h.getContentType().contains("application/json")) throw new IOException();
            StringBuilder b = new StringBuilder();
            try (BufferedReader r =
                new BufferedReader(new InputStreamReader(h.getInputStream(), "UTF-8"))) {
              String line;
              while ((line = r.readLine()) != null) b.append(line);
            }
            JSONObject data = new JSONObject(b.toString());
            data.getJSONArray("records");
            ui.post(
                () -> {
                  SharedPreferences.Editor edit =
                      p.edit()
                          .putString("cache", data.toString())
                          .putLong("sync", System.currentTimeMillis())
                          .putBoolean("error", false);
                  for (int n = 0; n < send.length(); n++) {
                    JSONObject item = send.optJSONObject(n);
                    String k = "out:" + item.optString("id");
                    if (item.toString().equals(p.getString(k, ""))) edit.remove(k);
                  }
                  edit.apply();
                  Alerts.schedule(app);
                  Board.refresh(app);
                  if (continueSync) run(app, callback);
                  else if (callback != null) callback.run();
                });
          } catch (Exception e) {
            ui.post(
                () -> {
                  p.edit().putBoolean("error", true).apply();
                  Board.refresh(app);
                  if (callback != null) callback.run();
                });
          } finally {
            if (h != null) h.disconnect();
          }
        });
  }
}
