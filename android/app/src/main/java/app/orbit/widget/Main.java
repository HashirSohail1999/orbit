package app.orbit.widget;

import android.app.*;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public class Main extends Activity {
  WebView page;
  String home;

  void setup() {
    LinearLayout l = new LinearLayout(this);
    l.setOrientation(1);
    l.setGravity(Gravity.CENTER);
    l.setPadding(42, 56, 42, 56);
    TextView title = new TextView(this);
    title.setText("◉  ORBIT");
    title.setTextSize(25);
    title.setTextColor(Board.lime);
    l.addView(title);
    TextView body = new TextView(this);
    body.setText(
        "Enter your own production Netlify site address. Verify the address before entering your"
            + " Orbit key on the next screen.");
    body.setPadding(0, 40, 0, 20);
    l.addView(body);
    EditText address = new EditText(this);
    address.setSingleLine();
    address.setHint("https://your-site.netlify.app");
    address.setInputType(
        android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
    l.addView(address, -1, -2);
    Button save = new Button(this);
    save.setText("Connect to Orbit");
    l.addView(save);
    save.setOnClickListener(
        v -> {
          String input = address.getText().toString().trim().toLowerCase(java.util.Locale.US);
          if (!input.matches("https://[a-z0-9][a-z0-9.-]*[.][a-z]{2,63}/?")) {
            address.setError("Use an HTTPS site address without paths or parameters.");
            return;
          }
          String url = input.endsWith("/") ? input : input + "/";
          new AlertDialog.Builder(this)
              .setTitle("Use this planner?")
              .setMessage(
                  url
                      + "\n\n"
                      + "Only continue if you control this site. To switch later, clear the app"
                      + " storage.")
              .setNegativeButton("Cancel", null)
              .setPositiveButton(
                  "Connect",
                  (a, k) -> {
                    getSharedPreferences("widget", 0).edit().putString("origin", url).apply();
                    recreate();
                  })
              .show();
        });
    setContentView(l);
  }

  TextView status;
  boolean loadFailed;
  Handler handler = new Handler(Looper.getMainLooper());
  final Runnable poll =
      new Runnable() {
        public void run() {
          if (!isFinishing() && page != null && trusted(page.getUrl())) refresh();
          handler.postDelayed(this, 30000);
        }
      };

  boolean trusted(String url) {
    return url != null && url.startsWith(home);
  }

  void choose() {
    if (checkSelfPermission("android.permission.READ_CALENDAR") != 0) {
      new AlertDialog.Builder(this)
          .setTitle("Import from Android calendars?")
          .setMessage(
              "Android grants read access to all device calendars. You choose the calendar and"
                  + " individual events to copy to your private Orbit site.")
          .setPositiveButton(
              "Continue",
              (a, b) -> requestPermissions(new String[] {"android.permission.READ_CALENDAR"}, 17))
          .setNegativeButton("Cancel", null)
          .show();
      return;
    }
    Importer.pick(this);
  }

  public void onRequestPermissionsResult(int n, String[] p, int[] r) {
    if (n == 29) {
      Alerts.schedule(this);
      return;
    }
    if (n == 17 && r.length > 0 && r[0] == 0) choose();
  }

  void refresh() {
    if (loadFailed || page == null) return;
    status.setText("Refreshing widgets…");
    Sync.run(
        this,
        () -> {
          if (!isDestroyed() && !loadFailed && page != null) {
            boolean error = getSharedPreferences("widget", 0).getBoolean("error", false);
            status.setText(
                error ? "Offline or sign in needed  ·  Retry" : "Widgets synced  ·  Refresh");
          }
        });
  }

  public void onCreate(Bundle b) {
    super.onCreate(b);
    home = Sync.home(this);
    if (home.isEmpty()) {
      setup();
      return;
    }
    try {
      openPlanner();
    } catch (RuntimeException | LinkageError e) {
      connectionError("Opening planner · " + e.getClass().getSimpleName());
    }
  }

  void connectionError(String reason) {
    if (isFinishing() || isDestroyed()) return;
    handler.removeCallbacksAndMessages(null);
    WebView failed = page;
    page = null;
    LinearLayout panel = new LinearLayout(this);
    panel.setOrientation(LinearLayout.VERTICAL);
    panel.setGravity(Gravity.CENTER);
    panel.setPadding(48, 64, 48, 64);
    TextView message = new TextView(this);
    message.setText("Orbit couldn't open the planner.\n\n" + reason +
        "\n\nCheck your connection and Android System WebView, then retry.");
    panel.addView(message);
    Button retry = new Button(this);
    retry.setText("Retry");
    retry.setOnClickListener(v -> recreate());
    panel.addView(retry);
    setContentView(panel);
    if (failed != null) {
      if (failed.getParent() instanceof ViewGroup)
        ((ViewGroup) failed.getParent()).removeView(failed);
      failed.destroy();
    }
  }

  void openPlanner() {
    LinearLayout root = new LinearLayout(this);
    root.setOrientation(1);
    root.setOnApplyWindowInsetsListener(
        (v, i) -> {
          v.setPadding(0, i.getSystemWindowInsetTop(), 0, i.getSystemWindowInsetBottom());
          return i;
        });
    page = new WebView(this);
    FrameLayout content = new FrameLayout(this);
    content.addView(page, -1, -1);
    ProgressBar opening = new ProgressBar(this);
    opening.setContentDescription("Opening Orbit");
    opening.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(Board.lime));
    content.addView(opening, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
    root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
    status = new TextView(this);
    status.setGravity(Gravity.CENTER);
    status.setPadding(8, 25, 8, 25);
    status.setTextColor(Board.lime);
    status.setText("Refresh widgets");
    status.setOnClickListener(v -> refresh());
    LinearLayout bar = new LinearLayout(this);
    bar.addView(status, new LinearLayout.LayoutParams(0, -2, 1));
    TextView alerts = new TextView(this);
    alerts.setText("Alerts");
    alerts.setTextColor(Board.lime);
    alerts.setPadding(18, 25, 18, 25);
    alerts.setOnClickListener(v -> Alerts.menu(this));
    bar.addView(alerts);
    TextView cal = new TextView(this);
    cal.setPadding(20, 25, 24, 25);
    cal.setText("Import");
    cal.setTextColor(Board.white);
    cal.setOnClickListener(v -> choose());
    bar.addView(cal);
    bar.setVisibility(View.INVISIBLE);
    root.addView(bar, -1, -2);
    setContentView(root);
    page.setBackgroundColor(Color.BLACK);
    WebSettings s = page.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    page.setWebChromeClient(new WebChromeClient());
    page.setWebViewClient(
        new WebViewClient() {
          public android.webkit.WebResourceResponse shouldInterceptRequest(
              WebView v, WebResourceRequest r) {
            if ("POST".equals(r.getMethod())
                && (home + "api/tasks").equals(r.getUrl().toString())) {
              handler.postDelayed(
                  () -> {
                    if (!isDestroyed() && page == v && trusted(v.getUrl())) refresh();
                  },
                  1500);
            }
            return null;
          }

          public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String h = u.getHost();
            if (!"https".equals(u.getScheme()) || h == null) return true;
            if (trusted(u.toString())) return false;
            try {
              startActivity(new Intent(Intent.ACTION_VIEW, u));
            } catch (Exception ignored) {
            }
            return true;
          }

          public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
            if (page == v) connectionError("WebView stopped");
            return true;
          }

          public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && v == page) {
              loadFailed = true;
              reveal(v);
              status.setText("Connection failed (" + error.getErrorCode() + ") · Retry");
              status.setOnClickListener(view -> recreate());
            }
          }

          private void reveal(WebView v) {
            if (page != v) return;
            opening.setVisibility(View.GONE);
            bar.setVisibility(View.VISIBLE);
          }

          @Override public void onPageCommitVisible(WebView v, String url) {
            reveal(v);
          }

          public void onPageFinished(WebView v, String url) {
            reveal(v);
            if (page == v && trusted(url)) {
              CookieManager.getInstance().flush();
              handler.postDelayed(
                  () -> {
                    if (!isDestroyed() && page == v) refresh();
                  },
                  950);
            }
          }
        });
    Uri.Builder u = Uri.parse(home).buildUpon();
    Intent it = getIntent();
    if (it.hasExtra("date")) u.appendQueryParameter("date", it.getStringExtra("date"));
    u.appendQueryParameter("mode", "" + it.getIntExtra("mode", 1));
    String task = it.getStringExtra("task");
    if (task != null && task.matches("[a-f0-9-]{36}")) u.appendQueryParameter("task", task);
    else if (it.getBooleanExtra("add", false)) u.appendQueryParameter("add", "1");
    page.loadUrl(u.build().toString());
    if (!Pull.register(this)) {
      Toast.makeText(this, "Background sync unavailable. Open Orbit to refresh widgets.",
          Toast.LENGTH_LONG).show();
    }
    if (!Alerts.prefs(this).contains("alerts")) {
      new AlertDialog.Builder(this)
          .setTitle("Enable task reminders?")
          .setMessage(
              "Get notifications for timed tasks on this device. Orbit will check for schedule"
                  + " updates in the background. Change this later under Alerts.")
          .setPositiveButton(
              "Enable",
              (a, k) -> {
                Alerts.prefs(this).edit().putBoolean("alerts", true).apply();
                if (!Alerts.allowed(this)) Alerts.ask(this);
                else Alerts.schedule(this);
              })
          .setNegativeButton(
              "Later", (a, k) -> Alerts.prefs(this).edit().putBoolean("alerts", false).apply())
          .show();
    }
  }

  protected void onResume() {
    super.onResume();
    Alerts.schedule(this);
    handler.postDelayed(poll, 5000);
  }

  protected void onPause() {
    handler.removeCallbacks(poll);
    if (page != null && trusted(page.getUrl())) Sync.run(this, null);
    super.onPause();
  }

  protected void onDestroy() {
    handler.removeCallbacksAndMessages(null);
    if (page != null) page.destroy();
    super.onDestroy();
  }

  public void onBackPressed() {
    if (page != null && page.canGoBack() && !trusted(page.getUrl())) page.goBack();
    else super.onBackPressed();
  }
}
