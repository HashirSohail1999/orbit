package app.orbit.widget;

import android.app.job.*;
import android.content.*;

public class Pull extends JobService {
  public static boolean register(Context c) {
    try {
    JobScheduler jobs = c.getSystemService(JobScheduler.class);
    if (jobs == null) return false;
    if (jobs.getPendingJob(73) != null) return true;
    return jobs.schedule(
          new JobInfo.Builder(73, new ComponentName(c, Pull.class))
              .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
              .setPeriodic(900000L)
              .setPersisted(true)
              .build()) == JobScheduler.RESULT_SUCCESS;
    } catch (RuntimeException e) {
      android.util.Log.w("Orbit", "Background sync unavailable: " + e.getClass().getSimpleName());
      return false;
    }
  }

  public boolean onStartJob(JobParameters p) {
    Sync.run(this, () -> jobFinished(p, false));
    return true;
  }

  public boolean onStopJob(JobParameters p) {
    return false;
  }
}
