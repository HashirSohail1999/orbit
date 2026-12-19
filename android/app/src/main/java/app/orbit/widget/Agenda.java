package app.orbit.widget;

import android.appwidget.AppWidgetManager;
import android.content.*;
import android.widget.*;
import java.time.*;
import java.util.*;

public class Agenda extends RemoteViewsService {
  public RemoteViewsFactory onGetViewFactory(Intent intent) {
    return new Rows(getApplicationContext(), intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1));
  }

  static final class Entry {
    String heading;
    Task task;
    LocalDate date;
    boolean late, done;
    Entry(String text,boolean red) {heading=text;late=red;}
    Entry(Task t,LocalDate d,boolean overdue,boolean completed) {
      task=t; date=d; late=overdue; done=completed;
    }
  }

  static final class Rows implements RemoteViewsFactory {
    final Context c;
    final String key;
    final ArrayList<Entry> rows=new ArrayList<>();
    boolean bubbles, multiDay;
    LocalDate selected;
    static final int[] rings={R.drawable.ring0,R.drawable.ring1,R.drawable.ring2,R.drawable.ring3,R.drawable.ring4,R.drawable.ring5,R.drawable.ring6,R.drawable.ring7,R.drawable.ring8,R.drawable.ring9,R.drawable.ring10};
    static final int[] backgrounds={R.drawable.tone0,R.drawable.tone1,R.drawable.tone2,
      R.drawable.tone3,R.drawable.tone4,R.drawable.tone5,R.drawable.tone6,
      R.drawable.tone7,R.drawable.tone8,R.drawable.tone9,R.drawable.tone10};
    Rows(Context context,int id){c=context;key="agenda"+id;}
    public void onCreate(){onDataSetChanged();}
    public void onDestroy(){rows.clear();}
    public int getCount(){return rows.size();}
    public int getViewTypeCount(){return 2;}
    public RemoteViews getLoadingView(){return null;}
    public boolean hasStableIds(){return false;}
    public long getItemId(int position){return position;}

    public void onDataSetChanged(){
      Store db=new Store(c);
      populate(db,new Navigation(db.p,key,LocalDate.now()));
    }

    void populate(Store db, Navigation nav) {
      rows.clear();
      int mode=nav.mode;
      bubbles=nav.bubbles;
      multiDay=mode!=0;
      selected=nav.date;
      LocalDate today=nav.today, d=nav.date;
      if(db.p.getLong("sync",0)==0){
        rows.add(new Entry("Open Orbit to sync your planner",false));return;
      }
      ArrayList<Entry> completed = new ArrayList<>();
      if(mode==0 && d.equals(today)){
        ArrayList<Task> overdue=new ArrayList<>();
        for(Task t:db.tasks){
          if(!"Once".equals(t.repeat)||!t.date.isBefore(today)) continue;
          if(db.flags.containsKey(t.key(t.date))&&db.flags.get(t.key(t.date)).optBoolean("skip")) continue;
          if(db.done(t,t.date)){
            if(db.finishedOn(t,t.date,today)) completed.add(new Entry(t,t.date,false,true));
          } else overdue.add(t);
        }
        overdue.sort(Comparator.comparing((Task t)->t.date).thenComparingInt(t->t.start));
        if(!overdue.isEmpty())rows.add(new Entry("Overdue   ·   "+overdue.size(),true));
        for(Task t:overdue)rows.add(new Entry(t,t.date,true,false));
      }
      LocalDate start=mode==0?d:mode==1?Board.first(d,false):d.withDayOfMonth(1);
      int count=mode==0?1:mode==1?7:d.lengthOfMonth();
      for(int n=0;n<count;n++){
        LocalDate day=start.plusDays(n);
        ArrayList<Task> active=new ArrayList<>();
        for(Task t:db.day(day)){
          if(db.done(t,day)) completed.add(new Entry(t,day,false,true));
          else active.add(t);
        }
        if(mode!=0 && active.isEmpty())continue;
        String heading=Board.fmt(day,"EEEE, d MMM");
        if(mode!=0 && day.equals(today))heading="Today   ·   "+Board.fmt(day,"d MMM");
        // The fixed date bar already identifies the day. Only group multi-day lists.
        if (mode != 0) rows.add(new Entry(heading + "   ·   " + active.size(), false));
        else if (!rows.isEmpty() && !active.isEmpty())
          rows.add(new Entry(day.equals(today) ? "Today" : heading, false));
        for(Task t:active)rows.add(new Entry(t,day,false,false));
        if (active.isEmpty() && completed.isEmpty())
          rows.add(new Entry(rows.isEmpty() ? "No plans for this day" : "No tasks due today", false));
      }
      if(!completed.isEmpty()){
        rows.add(new Entry("Completed   ·   "+completed.size(),false));
        rows.addAll(completed);
      }
      if(rows.isEmpty())rows.add(new Entry("No plans this "+(mode==1?"week":"month"),false));
    }

    public RemoteViews getViewAt(int pos){
      if(pos<0||pos>=rows.size())return null;
      Entry item=rows.get(pos);
      Task t=item.task;
      if(t==null){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.section);
        v.setTextViewText(R.id.section,item.heading);
        v.setTextColor(R.id.section,item.late?0xffff897b:0xffc7cdcd);
        return v;
      }
      RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.entry);
      int ink=Board.color(t), index=10;
      for(int i=0;i<Board.inks.length;i++)if(Board.inks[i]==ink)index=i;
      if(item.done){ink=Board.muted;index=10;}
      boolean card=bubbles&&!item.done;
      v.setInt(R.id.tile,"setBackgroundResource",card?backgrounds[index]:0);
      v.setViewVisibility(R.id.rule,card?8:0);
      v.setImageViewResource(R.id.tick,item.done?R.drawable.checked:rings[index]);

      v.setContentDescription(R.id.tick,(item.done?"Reopen ":"Complete ")+t.name);
      v.setTextViewText(R.id.name,t.name);
      v.setTextColor(R.id.name,item.done?Board.muted:0xfff3f5f6);
      if(item.done){android.text.SpannableString title=new android.text.SpannableString(t.name); title.setSpan(new android.text.style.StrikethroughSpan(),0,title.length(),33);v.setTextViewText(R.id.name,title);}
      String time=t.start<0?"All day":Task.clock(t.start)+"–"+Task.clock(t.start+t.mins);
      if(item.late || (item.done && (multiDay || !item.date.equals(selected))))
        time=Board.fmt(item.date,"d MMM")+"  ·  "+time;
      if(!"Once".equals(t.repeat))time+="  ↻";
      if(!t.tag.isEmpty()&&!t.tag.equalsIgnoreCase("Google Calendar")&&!t.tag.equalsIgnoreCase("Google Tasks"))
        time+="   ·   "+t.tag;
      if (!t.description.trim().isEmpty()) time += "   ·   Notes";
      v.setTextViewText(R.id.meta,time);
      v.setTextColor(R.id.meta,item.late?0xffff897b:ink);
      Intent row = new Intent().putExtra("task", t.id).putExtra("date", item.date.toString());
      v.setContentDescription(R.id.taskBody, "Edit " + t.name + ", " + time);
      v.setOnClickFillInIntent(R.id.taskBody, new Intent(row).putExtra("action", "edit"));
      v.setOnClickFillInIntent(R.id.tick, new Intent(row).putExtra("action", "tick")
          .putExtra("desired", !item.done));
      return v;
    }
  }
}
