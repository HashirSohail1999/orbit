# Orbit 0.5.2 · Calendar design

This patch is for Orbit 0.5 with custom recurrence. Back up any local edits to the included paths. Merge the archive into the repository root beside package.json. Run the first command to check the repo, run tests and see changed paths. Review your changes before the second command. It commits the listed patch files and pushes main, including earlier unpushed commits.

~~~sh
node scripts/publish-colors.mjs
node scripts/publish-colors.mjs --push
~~~

If dependencies are missing, run npm ci. No new dependencies, keys, data migration or database configuration are required. After Netlify publishes, reload Orbit. Refresh Orbit Planner in ChatGPT Plugins to expose the optional color argument.

## Calendar layout

Inter Variable is bundled under web/fonts with its license and cached by the offline app. At 761–1179 CSS pixels the calendar takes the full width. Use Agenda or a date heading to open the day panel. Press Escape or click outside it to return. Wide desktop windows show a collapsible agenda alongside the calendar. Small screens keep the selected agenda below the overview. Add task opens quick entry and Details opens the full editor. The Today button is in the date toolbar.

## Choose a style

Open the palette icon beside Settings. Soft has tinted calendar blocks and bright edges. Vivid has solid fills. This preference stays on the current browser. The agenda keeps its dark background in both modes. Week and month on small screens use a compact overview. Tap a date for its full agenda. The calendar widens very short blocks vertically for visibility when there is space. Open a task to see its exact range.

## Choose a color

Open Details, then Task color. Use Auto or choose a swatch. On repeating tasks choose Edit series or Edit this date. Editing one date follows Orbit's existing behavior and detaches the exception. Priority remains independent. Colors assigned in Details sync with the task. Changing the appearance alone never edits a task.

Automatic colors use recognized categories first. New categories get a consistent palette color. For blank categories and Google Calendar or Google Tasks imports, Orbit matches words in the title. This is a local approximation, and it cannot recover exact original Google colors. The legend describes the automatic defaults. Manual overrides can be any palette color.

The MCP create_task, create_tasks and update_task tools accept color values auto, sky, violet, coral, gold, aqua, peach, green, rose, iris, pink and slate. Examples include “Make my Saturday laundry series aqua” and “Switch my workout back to automatic colors.”

The Android source includes matching widget colors. An existing native widget needs a later build to display the new palette. The installed web app picks up the new design after deployment and reload. The preview HTML is a separate offline demo with sample data. Do not copy it to the repo.
