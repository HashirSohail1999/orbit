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
        : fmt(a, a.getMonth() == b.getMonth() ? "d" : "d MMM") + "–" + fmt(b, "d MMM");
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
        if (i.getStringExtra("task")==null || i.getStringExtra("date")==null) return;
        if (!i.hasExtra("desired")) { refresh(c); return; }
        new Store(c).complete(i.getStringExtra("task"), LocalDate.parse(i.getStringExtra("date")),i.getBooleanExtra("desired",false));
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

  static LocalDate selected(LocalDate today,int mode,int offset){
    return mode==0?today.plusDays(offset):mode==1?today.plusWeeks(offset):today.plusMonths(offset);
  }
  public void onDeleted(Context c,int[] ids){
    SharedPreferences.Editor e=c.getSharedPreferences("widget",0).edit();
    for(int id:ids) for(String suffix:new String[]{"","o","b","g","base"}) e.remove("agenda"+id+suffix);
    e.apply();
  }
  void render(Context c,AppWidgetManager m,int id,int op){
    if(id<=0)return;
    SharedPreferences p=c.getSharedPreferences("widget",0);
    String key="agenda"+id;
    Navigation nav=new Navigation(p,key,LocalDate.now());
    if(op!=0) { nav.move(op); nav.save(p,key); }
    int mode=nav.mode;
    boolean bubbles=nav.bubbles,chart=mode!=0&&nav.grid;
    LocalDate d=nav.date;
    boolean legacy=false;
    RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.board);
    int[] tabs = {R.id.day, R.id.week, R.id.month};
    String[] names = {"Day", "Week", "Month"};
    for (int n = 0; n < tabs.length; n++) {
      v.setTextColor(tabs[n], n == mode ? lime : 0xffb4bbbf);
      v.setInt(tabs[n], "setBackgroundResource", n == mode ? R.drawable.period_active : 0);
      v.setContentDescription(tabs[n], names[n] + (n == mode ? ", selected" : ""));
    }
    String range = mode == 0 ? fmt(d, d.getYear() == nav.today.getYear() ? "EEEE, d MMM" : "EEE, d MMM yyyy")
        : label(d, mode == 2);
    v.setTextViewText(R.id.date, range);
    v.setContentDescription(R.id.date, range + ", return to today");
    v.setViewVisibility(R.id.grid,chart?0:8);
    v.setViewVisibility(R.id.list,chart?8:0);
    int flags=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
    int[] controls = {R.id.prev, R.id.next, R.id.date, R.id.day, R.id.week, R.id.month};
    int[] ops = {-1, 1, 4, Navigation.DAY, Navigation.WEEK, Navigation.MONTH};
    Intent settings = new Intent(c, WidgetSettings.class).putExtra("id", id)
        .setData(android.net.Uri.parse("orbit://settings/" + id));
    v.setOnClickPendingIntent(R.id.settings, PendingIntent.getActivity(c, id, settings, flags));
    for(int n=0;n<controls.length;n++){
      Intent it=new Intent(c,Board.class).setAction("orbit.widget").setData(android.net.Uri.parse("orbit://control/"+id+"/"+ops[n])).putExtra("id",id).putExtra("op",ops[n]);
      v.setOnClickPendingIntent(controls[n],PendingIntent.getBroadcast(c,id*10+n,it,flags));
    }
    for(int target:new int[]{R.id.home,R.id.add,R.id.grid}){
      Intent open=new Intent(c,target==R.id.add ? AddSheet.class : Main.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP)
          .putExtra("mode",mode).putExtra("date",d.toString());
      v.setOnClickPendingIntent(target,PendingIntent.getActivity(c,id*10+(target==R.id.add?7:8),open,flags));
    }
    if(chart){
      android.util.DisplayMetrics dm=c.getResources().getDisplayMetrics();
      int w=Math.min(840,(int)Math.sqrt(dm.widthPixels*(double)dm.heightPixels));
      v.setImageViewBitmap(R.id.grid,new Art().draw(new Store(c),d,mode==2,w,w*6/7));
    }else{
      // Deliver the labels and rows in one update. Keep a streaming adapter for large lists.
      if(android.os.Build.VERSION.SDK_INT < 31 || !Inline.attach(c,id,v,nav)){
        legacy=true;
        Intent service=new Intent(c,Agenda.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id)
          .setData(android.net.Uri.parse("orbit://agenda57/"+id+"/"+mode+"/"+d+"/"+bubbles));
        v.setRemoteAdapter(R.id.list,service);
      }
      int mutable=PendingIntent.FLAG_UPDATE_CURRENT;
      if(android.os.Build.VERSION.SDK_INT>=31)mutable|=PendingIntent.FLAG_MUTABLE;
      v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, id,
          new Intent(c, RowAction.class).setData(android.net.Uri.parse("orbit://row57/" + id))
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION), mutable));
      if(op!=0&&op!=5)v.setScrollPosition(R.id.list,0);
    }
    m.updateAppWidget(id,v);
    if(legacy)m.notifyAppWidgetViewDataChanged(id,R.id.list);
  }

  static final class Inline {
    static boolean attach(Context c,int id,RemoteViews widget,Navigation nav){
      Agenda.Rows rows=new Agenda.Rows(c,id);
      rows.populate(new Store(c),nav);
      if(rows.getCount()>180)return false;
      RemoteViews.RemoteCollectionItems.Builder builder=new RemoteViews.RemoteCollectionItems.Builder()
          .setHasStableIds(false).setViewTypeCount(2);
      for(int pos=0;pos<rows.getCount();pos++)builder.addItem(pos,rows.getViewAt(pos));
      RemoteViews.RemoteCollectionItems items=builder.build();
      android.os.Parcel parcel=android.os.Parcel.obtain();
      try{
        items.writeToParcel(parcel,0);
        if(parcel.dataSize()>320*1024)return false;
      }finally{ parcel.recycle(); }
      widget.setRemoteAdapter(R.id.list,items);
      return true;
    }
  }
}
