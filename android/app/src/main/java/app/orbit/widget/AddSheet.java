package app.orbit.widget;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.inputmethod.InputMethodManager;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.UUID;
import org.json.*;

/** Launcher popup. The editor runs only packaged assets, never remote HTML. */
public final class AddSheet extends Activity {
  private static final String ROOT = "https://appassets.androidplatform.net/";
  private WebView page;
  private String day;
  private boolean saved;

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    if (Sync.home(this).isEmpty()) {
      Toast.makeText(this, "Connect Orbit before adding tasks.", Toast.LENGTH_LONG).show();
      finish();
      return;
    }
    day = getIntent().getStringExtra("date");
    if (day == null) day = LocalDate.now().toString();
    page = new WebView(this);
    page.setBackgroundColor(Color.TRANSPARENT);
    // Resize the WebView itself so fixed dialogs see the space above the keyboard.
    // Older Android versions resize the window via adjustResize in the manifest.
    FrameLayout container = new FrameLayout(this);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      container.setOnApplyWindowInsetsListener((view, insets) -> {
        android.graphics.Insets safe = insets.getInsets(
            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    WebSettings settings = page.getSettings();
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setJavaScriptEnabled(true);
    page.setWebChromeClient(new WebChromeClient());
    page.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true;
      }

      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        String url = req.getUrl().toString();
        if (url.startsWith(ROOT)) {
          String path = url.substring(ROOT.length());
          String type = null;
          switch (path) {
            case "quick.html": type = "text/html"; break;
            case "app.js": case "recurrence.js": type = "text/javascript"; break;
            case "styles.css": type = "text/css"; break;
            case "fonts/Inter.woff2": type = "font/woff2"; break;
          }
          if (type != null) {
            try {
              return new WebResourceResponse(type, path.endsWith("woff2") ? null : "UTF-8",
                  getAssets().open(path));
            } catch (IOException e) {
              runOnUiThread(() -> unavailable());
            }
          }
        }
        return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
      }

      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) unavailable();
      }

      @Override public void onPageFinished(WebView view, String url) {
        if (!url.equals(ROOT + "quick.html") || isFinishing()) return;
        view.evaluateJavascript("!!document.querySelector('#modal[open] #name')", ready -> {
          if (isFinishing() || isDestroyed()) return;
          if (!"true".equals(ready)) { unavailable(); return; }
          view.requestFocus();
          getSystemService(InputMethodManager.class).showSoftInput(view, InputMethodManager.SHOW_IMPLICIT);
        });
      }
    });
    page.addJavascriptInterface(new Editor(), "OrbitAdd");
    container.addView(page, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
    setContentView(container);
    page.loadUrl(ROOT + "quick.html");
  }

  private void unavailable() {
    if (isFinishing() || isDestroyed()) return;
    Toast.makeText(this, "Couldn’t open Quick Add. Update Android System WebView.", Toast.LENGTH_LONG).show();
    finish();
  }

  public final class Editor {
    @JavascriptInterface public String day() { return day; }

    @JavascriptInterface public String schedule() {
      JSONArray rows = new JSONArray();
      for (JSONObject row : new Store(AddSheet.this).records.values()) {
        if (row.optBoolean("deleted")) continue;
        // Only include the fields used for suggestions and overlap previews.
        row.remove("description");
        rows.put(row);
      }
      return rows.toString();
    }

    @JavascriptInterface public synchronized boolean create(String data) {
      if (saved || data == null || data.length() > 70000) return false;
      try {
        JSONObject row = new JSONObject(data);
        String id = UUID.randomUUID().toString();
        row.put("id", id).put("rev", System.currentTimeMillis() * 1024L);
        if (row.has("deleted") || row.getString("name").trim().isEmpty()) return false;
        saved = getSharedPreferences("widget", 0).edit().putString("out:" + id, row.toString()).commit();
        return saved;
      } catch (JSONException e) {
        return false;
      }
    }

    @JavascriptInterface public synchronized void dismiss() {
      runOnUiThread(() -> {
        if (isFinishing() || isDestroyed()) return;
        if (saved) {
          Board.refresh(AddSheet.this);
          Alerts.schedule(AddSheet.this);
          sendBroadcast(new Intent(AddSheet.this, Board.class).setAction("orbit.refresh"));
        }
        finish();
      });
    }
  }

  @Override protected void onDestroy() {
    if (page != null) {
      page.removeJavascriptInterface("OrbitAdd");
      page.destroy();
    }
    super.onDestroy();
  }
}
