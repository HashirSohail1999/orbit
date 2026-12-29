package app.orbit.widget;

import android.app.*;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import org.json.JSONException;
import org.json.JSONObject;

/** A floating, launcher-owned task window. No WebView or network round trip to open. */
public final class TaskSheet extends Activity {
  private static final int PANEL = 0xff1a1c1f, WELL = 0xff24272b, CHIP = 0xff303338;
  private static final int FILL = -1, WRAP = -2;
  private WidgetEdit edit;
  private JSONObject original;
  private EditText title, notes, tag;
  private Button day, time, priority, reminder, one, series;
  private ImageButton tick;
  private boolean done;
  private Task task;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    try {
      String id = getIntent().getStringExtra("task");
      LocalDate date = LocalDate.parse(getIntent().getStringExtra("date"));
      Store db = new Store(this);
      for (Task t : db.day(date)) if (t.id.equals(id)) task = t;
      if (task == null) {
        unavailable();
        return;
      }
      original = db.records.get(id);
      edit = new WidgetEdit(original, date);
      done = db.done(task, date);
      if (state != null) {
        if (state.getLong("revision") != edit.revision) {
          unavailable();
          return;
        }
        edit.name = state.getString("title");
        edit.description = state.getString("notes");
        edit.tag = state.getString("tag");
        edit.date = LocalDate.ofEpochDay(state.getLong("day"));
        edit.series = state.getBoolean("series");
        edit.start = state.getInt("start");
        edit.end = state.getInt("end");
        edit.priority = state.getInt("priority");
        edit.reminder = state.getInt("reminder");
      }
    } catch (JSONException | java.time.DateTimeException e) {
      unavailable();
      return;
    }
    build();
  }

  private void unavailable() {
    Toast.makeText(this, "Task unavailable. Refresh the widget.", Toast.LENGTH_LONG).show();
    finish();
  }

  @Override
  protected void onSaveInstanceState(Bundle state) {
    super.onSaveInstanceState(state);
    if (title == null) return;
    readFields();
    state.putLong("revision", edit.revision);
    state.putString("title", edit.name);
    state.putString("notes", edit.description);
    state.putString("tag", edit.tag);
    state.putLong("day", edit.date.toEpochDay());
    state.putBoolean("series", edit.series);
    state.putInt("start", edit.start);
    state.putInt("end", edit.end);
    state.putInt("priority", edit.priority);
    state.putInt("reminder", edit.reminder);
  }

  private int dp(int n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  private GradientDrawable shape(int color, int radius) {
    GradientDrawable bg = new GradientDrawable();
    bg.setColor(color);
    bg.setCornerRadius(dp(radius));
    return bg;
  }

  private LinearLayout group(boolean vertical) {
    LinearLayout group = new LinearLayout(this);
    group.setOrientation(vertical ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
    group.setGravity(Gravity.CENTER_VERTICAL);
    return group;
  }

  private void expand(LinearLayout parent, View child) {
    parent.addView(child, new LinearLayout.LayoutParams(0, WRAP, 1));
  }

  private void gap(LinearLayout parent, int n) {
    parent.addView(new Space(this), dp(n), dp(n));
  }

  private Button button(String text, View.OnClickListener tap) {
    Button b = new Button(this);
    b.setAllCaps(false);
    b.setTextSize(14);
    b.setTextColor(Board.white);
    b.setText(text);
    b.setMinWidth(0);
    b.setMinimumWidth(0);
    b.setMinHeight(dp(44));
    b.setPadding(dp(7), dp(6), dp(7), dp(6));
    b.setBackground(shape(CHIP, 10));
    b.setOnClickListener(tap);
    return b;
  }

  private EditText field(String hint, String value, int size, int limit, int lines) {
    EditText f = new EditText(this);
    f.setTextSize(size);
    f.setTextColor(Board.white);
    f.setHintTextColor(0xffa4abb4);
    f.setHint(hint);
    f.setBackground(null);
    f.setGravity(Gravity.START | Gravity.TOP);
    f.setPadding(dp(6), dp(10), dp(8), dp(8));
    f.setFilters(new InputFilter[] {new InputFilter.LengthFilter(limit)});
    f.setInputType(
        InputType.TYPE_CLASS_TEXT
            | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            | (lines > 1 ? InputType.TYPE_TEXT_FLAG_MULTI_LINE : 0));
    f.setMaxLines(lines);
    f.setMinHeight(dp(44));
    f.setText(value);
    return f;
  }

  private void build() {
    Window window = getWindow();
    window.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
    setFinishOnTouchOutside(true);
    int radius = dp(22);
    GradientDrawable surface = shape(PANEL, 0);
    surface.setCornerRadii(new float[] {radius, radius, radius, radius, 0, 0, 0, 0});
    LinearLayout sheet = group(true);
    sheet.setBackground(surface);
    sheet.setPadding(dp(14), dp(10), dp(14), dp(14));
    sheet.setFocusableInTouchMode(true);
    sheet.requestFocus();
    View handle = new View(this);
    handle.setBackground(shape(0xff51555b, 2));
    LinearLayout.LayoutParams grip = new LinearLayout.LayoutParams(dp(36), dp(4));
    grip.gravity = Gravity.CENTER_HORIZONTAL;
    sheet.addView(handle, grip);
    LinearLayout header = group(false);
    TextView heading = new TextView(this);
    heading.setText(edit.recurring ? "  Orbit   /   " + task.repeat : "  Orbit   /   Task details");
    heading.setTextSize(14);
    heading.setTextColor(Board.muted);
    expand(header, heading);
    Button more = button("⋮", v -> more());
    more.setBackground(null);
    more.setTextSize(24);
    more.setContentDescription("More options");
    header.addView(more, dp(46), dp(46));
    sheet.addView(header, FILL, WRAP);

    ScrollView scroll = new ScrollView(this);
    LinearLayout body = group(true);
    scroll.addView(body, FILL, WRAP);
    sheet.addView(scroll, new LinearLayout.LayoutParams(FILL, WRAP, 1));

    LinearLayout text = group(true);
    text.setBackground(shape(WELL, 14));
    LinearLayout nameRow = group(false);
    nameRow.setGravity(Gravity.TOP);
    tick = new ImageButton(this);
    tick.setBackground(null);
    tick.setOnClickListener(
        v -> {
          Store current = new Store(this);
          current.complete(edit.id, edit.occurrence, !done);
          done = current.done(task, edit.occurrence);
          paintTick();
          refreshWidget();
        });
    nameRow.addView(tick, dp(44), dp(48));
    title = field("Task name", edit.name, 20, 500, 4);
    title.setTypeface(Typeface.DEFAULT_BOLD);
    expand(nameRow, title);
    text.addView(nameRow, FILL, WRAP);
    notes = field("Description", edit.description, 16, 10000, 1000);
    notes.setMinLines(2);
    notes.setPadding(dp(50), dp(3), dp(12), dp(14));
    notes.setLineSpacing(dp(2), 1);
    text.addView(notes, FILL, WRAP);
    body.addView(text, FILL, WRAP);
    gap(body, 9);

    if (edit.recurring) {
      LinearLayout scope = group(false);
      one =
          button(
              "This date",
              v -> {
                edit.series = false;
                paint();
              });
      series =
          button(
              "Entire series",
              v -> {
                if (!edit.date.equals(edit.occurrence)) {
                  toast("Restore the original date before switching to the entire series.");
                  return;
                }
                edit.series = true;
                paint();
              });
      expand(scope, one);
      gap(scope, 6);
      expand(scope, series);
      body.addView(scope, FILL, WRAP);
      gap(body, 8);
    }

    LinearLayout schedule = group(false);
    day = button("", v -> pickDate());
    time = button("", v -> pickTime());
    expand(schedule, day);
    gap(schedule, 6);
    expand(schedule, time);
    body.addView(schedule, FILL, WRAP);
    gap(body, 7);
    LinearLayout category = group(false);
    category.setBackground(shape(WELL, 10));
    TextView hash = new TextView(this);
    hash.setText("   #  ");
    hash.setTextColor(Board.lime);
    hash.setTextSize(18);
    category.addView(hash);
    tag = field("Category", edit.tag, 15, 80, 1);
    expand(category, tag);
    body.addView(category, FILL, WRAP);
    gap(body, 7);
    LinearLayout options = group(false);
    priority =
        button(
            "",
            v ->
                new AlertDialog.Builder(this)
                    .setTitle("Priority")
                    .setSingleChoiceItems(
                        new String[] {"P1 · Highest", "P2", "P3", "P4 · Normal"},
                        edit.priority - 1,
                        (d, i) -> {
                          edit.priority = i + 1;
                          paint();
                          d.dismiss();
                        })
                    .show());
    reminder = button("", v -> pickReminder());
    expand(options, priority);
    gap(options, 6);
    expand(options, reminder);
    body.addView(options, FILL, WRAP);
    gap(sheet, 12);
    LinearLayout actions = group(false);
    Button cancel = button("Cancel", v -> finish());
    cancel.setBackground(null);
    expand(actions, cancel);
    gap(actions, 8);
    Button save = button("Save", v -> save());
    save.setBackground(shape(Board.lime, 12));
    save.setTextColor(0xff11200d);
    expand(actions, save);
    sheet.addView(actions, FILL, WRAP);
    paint();
    setContentView(sheet);
    window.setLayout(Math.min(dp(560), getResources().getDisplayMetrics().widthPixels), WRAP);
    sheet.setTranslationY(dp(48));
    sheet.animate().translationY(0).setDuration(175).start();
  }

  private void paintTick() {
    tick.setImageResource(done ? R.drawable.checked : R.drawable.ring);
    tick.setColorFilter(done ? Board.lime : Board.color(task));
    tick.setContentDescription(done ? "Reopen task" : "Complete task");
  }

  private void paint() {
    paintTick();
    if (edit.recurring) {
      for (Button b : new Button[] {one, series}) {
        boolean active = (b == series) == edit.series;
        b.setSelected(active);
        b.setTextColor(active ? Board.lime : Board.muted);
        b.setBackground(shape(active ? 0xff31402c : WELL, 10));
      }
    }
    day.setText(Board.fmt(edit.date, "EEE, d MMM") + (edit.recurring ? "  ↻" : ""));
    day.setTextColor(edit.date.isBefore(LocalDate.now()) ? 0xffff978b : Board.white);
    time.setText(
        edit.start < 0 ? "All day" : Task.clock(edit.start) + " – " + Task.clock(edit.end));
    priority.setText("Priority   P" + edit.priority);
    reminder.setText(
        edit.reminder < 0 ? "Reminder off" : edit.reminder == 0 ? "At start" : lead(edit.reminder));
  }

  private String lead(int n) {
    return n == 1440 ? "1 day before" : n % 60 == 0 ? (n / 60) + " h before" : n + " min before";
  }

  private void pickDate() {
    if (edit.series) {
      toast("Select This date to move one occurrence.");
      return;
    }
    LocalDate d = edit.date;
    new DatePickerDialog(
            this,
            (view, y, m, day) -> {
              edit.date = LocalDate.of(y, m + 1, day);
              paint();
            },
            d.getYear(),
            d.getMonthValue() - 1,
            d.getDayOfMonth())
        .show();
  }

  private void pickTime() {
    new AlertDialog.Builder(this)
        .setTitle("Time")
        .setItems(
            new String[] {"Set start and end", "All day"},
            (dialog, which) -> {
              if (which == 1) {
                edit.start = edit.end = edit.reminder = -1;
                paint();
                return;
              }
              int start = edit.start < 0 ? 540 : edit.start;
              TimePickerDialog first =
                  new TimePickerDialog(
                      this,
                      (view, h, m) -> {
                        int from = h * 60 + m,
                            to = edit.end > from ? edit.end : Math.min(1440, from + 60);
                        TimePickerDialog last =
                            new TimePickerDialog(
                                this,
                                (picker, eh, em) -> {
                                  int until = eh * 60 + em;
                                  if (until == 0) until = 1440;
                                  if (until <= from) {
                                    toast("End time must be after start.");
                                    return;
                                  }
                                  edit.start = from;
                                  edit.end = until;
                                  paint();
                                },
                                (to / 60) % 24,
                                to % 60,
                                true);
                        last.setTitle("End time");
                        last.show();
                      },
                      start / 60,
                      start % 60,
                      true);
              first.setTitle("Start time");
              first.show();
            })
        .show();
  }

  private void pickReminder() {
    if (edit.start < 0) {
      toast("Set a time first to add a reminder.");
      return;
    }
    ArrayList<Integer> leads = new ArrayList<>(Arrays.asList(-1, 0, 5, 10, 15, 30, 60, 120, 1440));
    if (!leads.contains(edit.reminder)) leads.add(edit.reminder);
    String[] choices = new String[leads.size()];
    for (int i = 0; i < choices.length; i++)
      choices[i] = i == 0 ? "Off" : i == 1 ? "At start" : lead(leads.get(i));
    new AlertDialog.Builder(this)
        .setTitle("Reminder")
        .setSingleChoiceItems(
            choices,
            leads.indexOf(edit.reminder),
            (dialog, i) -> {
              edit.reminder = leads.get(i);
              paint();
              dialog.dismiss();
            })
        .show();
  }

  private void more() {
    readFields();
    if (edit.changed(original)) {
      toast("Save your changes before opening the full editor.");
      return;
    }
    new AlertDialog.Builder(this)
        .setTitle("More options")
        .setItems(
            new String[] {"Open in Orbit for repeat, color or deletion"},
            (dialog, i) -> {
              startActivity(
                  new Intent(this, Main.class)
                      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                      .putExtra("mode", 0)
                      .putExtra("task", edit.id)
                      .putExtra("date", edit.occurrence.toString()));
              finish();
            })
        .show();
  }

  private void readFields() {
    edit.name = title.getText().toString().replace('\n', ' ').replace('\r', ' ');
    edit.description = notes.getText().toString();
    edit.tag = tag.getText().toString();
  }

  private void toast(String message) {
    Toast.makeText(this, message, Toast.LENGTH_LONG).show();
  }

  private void save() {
    readFields();
    if (edit.recurring && !edit.description.equals(original.optString("description"))) {
      AlertDialog.Builder prompt = new AlertDialog.Builder(this)
          .setTitle("Apply changes to…")
          .setNegativeButton("Cancel", null);
      if (edit.date.equals(edit.occurrence)) {
        prompt.setItems(new String[] {
            "This task only",
            "This and following tasks · " + Board.fmt(edit.occurrence, "d MMM yyyy") + " onward",
            "Entire series · including earlier dates"
        }, (dialog, choice) -> persist(choice == 2, choice == 1));
      } else {
        prompt.setMessage("You also moved the task. Save the description separately to update other dates.")
            .setPositiveButton("This task only", (dialog, which) -> persist(false, false));
      }
      prompt.show();
      return;
    }
    persist(edit.series, false);
  }

  private void persist(boolean seriesChoice, boolean following) {
    boolean prior = edit.series;
    edit.series = seriesChoice;
    try {
      if (edit.save(new Store(this), following)) refreshWidget();
      finish();
    } catch (IllegalArgumentException e) {
      toast(e.getMessage());
    } catch (JSONException e) {
      toast("Couldn't save this task. Refresh the widget and try again.");
    } finally {
      edit.series = prior;
    }
  }

  private void refreshWidget() {
    Board.refresh(this);
    Alerts.schedule(this);
    sendBroadcast(new Intent(this, Board.class).setAction("orbit.refresh"));
  }
}
