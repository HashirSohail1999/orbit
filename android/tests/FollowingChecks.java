package app.orbit.widget;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.json.JSONObject;

public final class FollowingChecks {
  static void check(boolean test) {
    if (!test) throw new AssertionError("Unexpected series split");
  }

  public static void main(String[] args) throws Exception {
    JSONObject base = new JSONObject().put("id","repeat").put("r",12).put("d","2026-12-21")
        .put("custom",new JSONObject("{\"unit\":\"week\",\"interval\":2,\"days\":[\"MO\",\"WE\"]}"))
        .put("count",6).put("until","2027-01-20").put("description","Original").put("alert",10);
    JSONObject changed = new JSONObject(base.toString()).put("description","Edited");
    JSONObject done = new JSONObject().put("id","repeat@2027-01-04").put("done",true);
    JSONObject skip = new JSONObject().put("id","repeat@2027-01-06").put("skip",true);
    List<JSONObject> rows = SeriesSplit.following(base, changed, LocalDate.parse("2027-01-04"),
        Arrays.asList(done,skip));
    check(rows.size()==4);
    check(rows.get(0).getInt("count")==4 && rows.get(1).getInt("count")==2);
    check(rows.get(1).getString("until").equals("2026-12-23"));
    check(rows.get(0).getString("until").equals("2027-01-20"));
    check(rows.get(1).getString("description").equals("Original"));
    check(rows.get(0).getString("description").equals("Edited") && rows.get(0).getInt("alert")==10);
    check(rows.get(2).getBoolean("done") && rows.get(3).getBoolean("skip"));
    check(rows.get(3).getString("id").equals(changed.getString("id")+"@2027-01-06"));
    base = new JSONObject().put("id","month").put("r",5).put("d","2028-01-31");
    rows = SeriesSplit.following(base,new JSONObject(base.toString()),LocalDate.parse("2028-02-29"),
        Collections.emptyList());
    check(rows.size()==3 && rows.get(0).getString("d").equals("2028-01-31"));
    check(rows.get(2).getBoolean("skip") && rows.get(2).getString("id").endsWith("@2028-01-31"));
    System.out.println("Pass: widget following dates, bounded rule, flags and short month");
  }
}
