package app.orbit.widget;

import android.app.job.*;
import android.content.*;

public class Pull extends JobService {
  public static void register(Context c) {
    JobScheduler jobs = c.getSystemService(JobScheduler.class);
    if (jobs.getPendingJob(73) == null)
      jobs.schedule(
          new JobInfo.Builder(73, new ComponentName(c, Pull.class))
              .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
              .setPeriodic(900000L)
              .setPersisted(true)
              .build());
  }

  public boolean onStartJob(JobParameters p) {
    Sync.run(this, () -> jobFinished(p, false));
    return true;
  }

  public boolean onStopJob(JobParameters p) {
    return false;
  }
}
