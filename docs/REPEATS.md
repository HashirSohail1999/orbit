# Orbit 0.5 custom recurrence

Extract the ZIP into the existing Orbit CRUD repo next to package.json. Merge folders and replace the included files. No API key, database migration or new dependencies are needed.

Run the checks first. The second command commits the patch files and pushes main to HashirSohail1999/orbit. It will also publish any earlier unpushed commits on main. Review local changes first. If dependencies are missing, run npm ci.

~~~sh
node scripts/publish-recurrence.mjs
node scripts/publish-recurrence.mjs --push
~~~

After deployment reload Orbit, refresh Orbit Planner in ChatGPT Plugins and check that create_task accepts custom and count. Do not start the calendar import again. Existing dates remain unchanged. The new consolidator can also use custom rules.

## Custom editor

Choose Details → Repeat → Custom. Set the interval from 1 to 999 days, weeks, months or years. Weeks start on Monday. Choose one or more weekday buttons. Months support the start date, last calendar day, or first through fifth or last occurrence of a weekday. For a yearly anniversary select its first date. Custom rules skip missing dates such as February 29 in a non-leap year. Existing monthly presets retain their original month-end behavior.

The preview shows up to four dates. A start date that does not match the selected weekdays or monthly pattern advances to the first match. Choose Never, On date (inclusive), or After 1–730 scheduled occurrences. A skipped day still counts. To use After, select Custom even for a simple interval. Quick add accepts phrases such as Gym every 3 weeks 12:00-14:00 and Training alle 5 Tage 8-9 Uhr. Use Details for more complex rules.

## MCP format

Use a matching first date. For example, a 10-session routine on Mondays and Wednesdays every other week is represented as follows.

~~~json
{"title":"Training","date":"2026-12-21","start":"12:00","end":"13:00","repeat":"custom","custom":{"unit":"week","interval":2,"days":["MO","WE"]},"count":10}
~~~

Last Friday uses {"unit":"month","interval":1,"pattern":"last","weekday":"FR"}. The stored rule uses r=12. The end date for count is calculated automatically. Use either count or until. To remove an end condition use until set to an empty string. Change a rule with scope series. For description changes choose this task, this and following tasks, or the entire series. Changing the recurrence rule still applies to the series. Arbitrary iCalendar rule strings are unsupported.

The old Android widget does not understand custom rules. Update the native app before using these on the widget. No APK is included.

## Using repeats

Open Details, choose Repeat, and optionally set Repeat through. The final day is included when it matches the rule. For quick entry try Gym every 2 weeks 12:00-14:00 or Insurance quarterly. New rules extend the existing numeric list with 8 every two weeks, 9 quarterly, 10 yearly and 11 weekends. The optional until field stores YYYY-MM-DD. Yearly, quarterly and monthly rules clamp to the final day of shorter months. Times follow the local clock.

create_task and create_tasks accept repeat and until. Start on a matching date. The supported names in order are once, daily, weekdays, weekly, every_2_days, monthly, mon_wed_fri, tue_thu, every_2_weeks, quarterly, yearly and weekends. update_task accepts repeat and until inside changes. Use series for the whole routine, single for individual exceptions or converting a standalone task. Set until to an empty string to remove a cutoff. Setting repeat to once on a series retains its original start date. Changing cadence preserves dated flags.

## Existing imports

Read the dates first. Group only known copies of a single source event. Preview consolidate_tasks with apply false, exact sources of id and version, repeat and until. Use the last copied date for until to preserve coverage or an empty string for indefinite repetition. A successful preview makes no changes. On apply true, the first task becomes the series and the remaining supplied copies receive deletion markers in one conditional write. Unlisted tasks are left alone. Check for conflicts outside the supplied set before extending a series. Only 2–100 matching consecutive dated singles are supported per call. Edited versions, missing dates, mismatched fields, existing series and tasks with completion or skip records require separate review. Do not reimport one-off events.

Update all clients before using new patterns. The previous native widget cannot read rule IDs 8–11 and can show an empty schedule. It also ignores end dates. Install the current APK from the project README to update the widget.
