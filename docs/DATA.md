# Data, migration and recovery

## Move tasks from the previous hosted Orbit

1. In your existing hosted planner on PC, wait for **Synced**, then open Settings → Export backup. Save the JSON privately outside this repo. The sample-only HTML preview and the original Android-only app have different formats.
2. In your new Netlify deployment first sign in and wait for **Synced**. Export its current contents too if you already use it.
3. On PC go to Settings → Import a synced Orbit JSON backup and choose the old exported file (up to 5 MB). Review the count and confirm. Existing record IDs win. The count includes completion, skip and deletion records. This is a merge of missing records, not an overwrite or a continuous connection.
4. Let the sync indicator finish before closing. Verify several dates and recurring tasks in a second browser. Retain the old site and backup until satisfied. Use the same procedure to migrate tasks from local development.

## Task descriptions

Tap a task to read or edit its multiline description. When you save a changed description on a recurring task, choose **This task only** to create a separate task, **This and following tasks** to keep earlier dates unchanged, or **Entire series** for all linked dates. This choice applies to all edits in the save. Change the date or repeat rule separately for a forward edit. Previously detached tasks remain independent.

A forward edit splits the recurrence into two linked sets of dates with independent IDs. The earlier series ends before the selected date. The new series keeps the original cadence, remaining count, end date and applicable completion and skip flags. Short months may require an earlier hidden anchor to keep the original day of the month. Editing from the first date keeps the existing ID.

Expand the date and category area to change the schedule, priority, reminder or color. Save to sync. The circle beside a task changes completion independently.

Descriptions are optional plain text up to 10,000 UTF-16 code units. They travel with the task in sync, local caches, JSON exports and Orbit Planner tool results. Older records open with an empty description. To clear a description, delete its text and save.

## Where records live

| Place | Purpose |
| --- | --- |
| .data/tasks.json | Development data written atomically on the first change. Local only. |
| .data/access-key | Development key generated on first start. Never committed. |
| Netlify Blobs store orbit-v1, entry planner | Hosted snapshot including independent occurrence changes and deletion markers. |
| IndexedDB orbit-planner | Offline tasks and pending writes, scoped to the current web origin. |
| Android private app storage | Cached snapshot, queued widget actions, chosen URL and reminder preferences. |

The client polls once a minute while visible and on focus, writes after edits and retries pending changes when connected. The API accepts up to 50 changes per batch. It merges by ID and revision. Atomic conditional writes retry when another device saves concurrently. Conflicting edits to one ID use the newer device timestamp, so keep clocks correct. The entire snapshot travels on sync. This design targets a single personal schedule. Check provider usage periodically.

## Privacy and recovery

- Anyone with the production key can read and modify this one planner. Use only a site you control. The key stays in the server configuration and is entered over HTTPS. The browser receives a signed HttpOnly session cookie for 90 days. Rotate the key in Netlify and redeploy to invalidate prior sessions. Avoid connecting another site alias to a different person.
- Sign-in protects server requests. Local data is not separately encrypted by Orbit. A previously signed-in browser may open cached data offline for seven days after a successful session check. Prefer trusted devices. Signing out clears that browser's local database when possible. Clear device storage separately, especially Android widget caches. Sync first.
- Keep regular JSON exports outside the repository. Deleting a Git branch does not roll back the planner. Restoring deleted IDs into a new empty site is possible using a prior backup. To recover a single deleted task without changing the existing site, re-create it with a new ID.
- The API refuses requests when ORBIT_KEY is missing or malformed. Never paste the production key into an AI tool or use it for development. The packaged code contains no production tasks or credentials.

## Dragging calendar tasks

In Week, drag a block to change the day or time. Vertical moves snap to 15-minute slots and preserve duration. In Month, drag a task to a different date to keep its original time. All-day tasks stay all-day. On a touchscreen, hold the task briefly before dragging. Tap or click to open the existing editor. Press Escape or drop outside the calendar to cancel.

For repeating tasks, **This occurrence only** skips the original date and moves that occurrence to a separate task. **Entire series** shifts the linked schedule, including past dates, completion marks and skips. Previously detached tasks stay separate. Check the repeat pattern in the dialog before applying. Orbit disables the series option if the result cannot be represented by one repeat rule, such as splitting a group of alternating-week weekdays across two different weeks.

Changes use normal Orbit sync. Moving a Google Calendar import only changes the Orbit copy.
