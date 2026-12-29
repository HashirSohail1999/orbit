# Orbit Personal · Android 8+

Deploy the Netlify site first. This is a separate application ID from the old Orbit Companion, so you can keep both during migration. Do not enable reminders on both if that would cause duplicates. The wrapper opens the live planner using Android WebView. The phone needs a current Android System WebView.

## Install the included build

Use the [signed Android APK](https://github.com/HashirSohail1999/orbit/raw/refs/heads/main/downloads/Orbit-Personal.apk) or open downloads/Orbit-Personal.apk in the extracted project. If Android asks, allow installs for the browser or file manager only while installing. This is version 0.5.10-test (60), app ID app.orbit.portable. The APK launches the deployed web app and adds the native widgets and reminders.

The test signing key is excluded from Git and the ZIP. A build from another key, including Android Studio or Actions debug builds, cannot update this APK in place. If there is a signature conflict, verify synchronization and back up your data before uninstalling. A reinstall removes local app data and requires reconnecting and adding widgets again.

## A. Build using GitHub, without Android Studio

1. Push the repository including the hidden .github/workflows folder and android/gradle/wrapper/gradle-wrapper.jar. Enable GitHub Actions for the repo if it is disabled.
2. On GitHub choose Actions → Build Android test APK → Run workflow → main → Run workflow. This workflow is manual. Check GitHub plan usage for private runners.
3. Open the completed run and download Orbit-Personal-debug under Artifacts. Extract the artifact ZIP to obtain app-debug.apk. Transfer the APK to your phone and open it. Install only your own trusted build. Revoke temporary installation permissions afterward if you granted them.
4. Hosted runners generate temporary debug signing keys. A later workflow build may require uninstalling the previous debug build. Before uninstalling, sync all pending actions, export your tasks from the desktop site and verify them in another browser. For predictable updates, use a persistent signing key with option B.

## B. Build on Windows with Android Studio

Open the android subfolder as a Gradle project. Install JDK 17, Android SDK Platform 35 and Build Tools 35.0.0, accept SDK licenses and let Gradle sync. The wrapper downloads Gradle 8.9. Use Run with a USB-debugging device, or run these from the root of the repo in PowerShell with JAVA_HOME and ANDROID_HOME configured.

```powershell
cd android
.\gradlew.bat :app:assembleDebug
```

The file is app/build/outputs/apk/debug/app-debug.apk. On macOS/Linux use bash gradlew :app:assembleDebug from android. For ongoing personal use, choose Build → Generate Signed Bundle / APK → APK in Android Studio. Keep the keystore and passwords private and backed up off-repo. Use the same keystore and increment versionCode for future releases.

## Connect the app

1. Enter your permanent HTTPS site root, such as https://your-orbit-site.netlify.app, without a path. Check the address before continuing. To switch hosts later, sync first and clear the Android app's storage.
2. Enter the same production key you use on the desktop site. Chrome and the companion have separate sessions. Wait for the planner to show Synced and tap Refresh on the bottom bar. The companion needs its own successful sign-in to update widgets and reminders.
3. Add a task on PC, refresh the phone, check it off on the daily widget, then refresh PC. Web edits deploy independently. Browser-only installation cannot provide native widgets.
4. If you have problems, check the exact HTTPS URL, key, network, WebView version and background restrictions. Check pending changes before clearing storage. Clearing the app removes local preferences, unsent changes and the cached session.

## Notifications

Open Orbit Personal after connecting it to your planner. Enable reminders and allow Android notifications. In Alerts → Options, send a test notification. If necessary use Notification settings and enable the Task reminders channel. Allow precise alarms when available to request exact delivery, otherwise timing is approximate. Device restrictions can delay alerts. Test before relying on them.

The companion needs a signed-in session and a successful sync. The browser alone cannot schedule these Android alerts. Timed tasks without a custom reminder default to the start, including older timed tasks. All-day tasks without times have no alert. Add !10m, !1h or !off, or choose a reminder in Details. The maximum lead is 24 hours. Times follow the phone's clock. If the reminder time already passed before sync, that reminder is missed. Check Alerts for the next scheduled time.

A background job requests network sync about every 15 minutes. Android may defer it. For near-term changes on PC, refresh inside the companion and verify the next alert. Already scheduled alerts use the local task snapshot. Completion, skips, edits and deletion affect reminders once synced. Offline devices may have stale reminders.

## Widgets

Install 0.5.10 over the earlier personal build. Long-press the home screen and choose Widgets → Orbit Personal if you need to add the widget.

- Tap **Day**, **Week** or **Month** to change views. Use the date arrows above the list to move by that period. Tap the date to return to today.
- Tap a task in the agenda to bring up a bottom sheet over the home screen. Edit the title, description, date, time, category, priority or reminder and tap **Save**. When you change the description on a repeating task, choose **This task only**, **This and following tasks** or **Entire series**. Your choice covers all edits in that save. Save date changes separately to update future descriptions. To move one occurrence use **This date**. Use **⋮** to open Orbit for custom recurrence, colors or deletion.
- The sheet reads the widget cache and queues saves locally for sync. Cancel discards field edits. The circle takes effect immediately, even if you cancel. If you have unsynced edits, keep the app installed and reconnect before editing the same task elsewhere.
- Only the circle completes or reopens that occurrence. Completed items appear at the end of the list.
- Open the gear to switch between agenda and calendar grid in Week and Month, change colored task backgrounds, check sync time or sync now. The optional grid is an image that opens the full planner. Use the agenda for individual task taps.
- Tap **+** to add a task for the date shown on the widget. The standalone **Quick Add** widget starts on today. Both open Quick Add at the top of the home screen. The popup resizes above the keyboard. Scroll the schedule preview or Details form when space is tight. Enter a task in English or German and tap **Save**, or choose **Details** for the full form, including description, category, date or Inbox, start and end, custom repeats, priority, reminder and color. The popup uses the bundled web editor and your cached schedule. It can queue a task offline after the initial connection.

Android requests periodic updates roughly every 30 minutes and may defer them. Use the gear and tap Sync now to refresh sooner. While the wrapper is open it checks approximately every 30 seconds. Updates depend on connectivity and a valid site session. Native widget actions are queued locally and can be retried after reconnecting. Widget display uses a snapshot of the last successful server response. Pending browser changes are separate until synced. Avoid making competing edits offline.

## Calendar bridge

Optional and manual. Have ChatGPT schedule a Google Calendar event on a calendar visible to Android. Tap Import in the companion, grant read access, choose the calendar and select events to copy. Approval copies the selected titles and times as tasks into your private Orbit database. No descriptions, account names, or guests are included. Copies are independent and do not track later edits. The picker covers the next 31 days, up to 50 at a time, and skips multi-day events. Recurrences become individual tasks. An unchanged event on the same device is skipped if its ID and start time match an existing imported record. No calendar write permission.


Use the desktop web app for JSON import and export. The Android calendar importer is optional. No physical device testing is implied by a successful build.
