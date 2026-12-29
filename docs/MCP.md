# Orbit for ChatGPT 0.4.2

## Upgrading an existing MCP installation

Extract Orbit-CRUD.zip into the Orbit repository root and replace the four files. Check git remote -v before committing. Keep your existing Netlify settings. Run node tests/mcp.mjs and npm test, then commit and push the four files. After publication open ChatGPT Plugins, select Orbit Planner and refresh its tools. Disconnect and reconnect to approve the new permissions. Earlier access tokens are intentionally invalidated. Your browser and Android sign-ins are unchanged.

## First installation with the full MCP package

This additive patch targets the single-owner Orbit 0.4 Netlify project. It needs the existing ORBIT_KEY and orbit-v1 Blobs store. No Android changes, new packages or database migrations are required.

1. Extract the archive at the repo root next to package.json. Merge folders. If these filenames already exist, review the differences first.
2. In Netlify open your project settings and add ORBIT_MCP_ORIGIN as a production environment variable available to Functions. Use exactly https://stunning-wisp-6b543e.netlify.app without a trailing slash. Leave ORBIT_KEY unchanged. Never share keys, cookies, consent links, codes or tokens.
3. In PowerShell from the project root run the following commands. Stop if a test fails. Check the staged changes before committing.

~~~powershell
npm.cmd ci
npm.cmd test
node tests/mcp.mjs
git add backend/mcp.mjs backend/mcp-tools.mjs netlify/functions/mcp.mjs tests/mcp.mjs docs/MCP.md
git diff --cached --stat
git commit -m "Connect Orbit to ChatGPT through OAuth MCP"
git push
~~~

4. Wait for the production Netlify deployment of this commit. If the site is deployed manually, deploy the entire project including Functions using the Netlify CLI. Uploading only web/ skips the backend. The local npm start server does not serve these new routes.
5. Open https://stunning-wisp-6b543e.netlify.app/.well-known/oauth-authorization-server and verify it returns JSON with the matching issuer and registration_endpoint. A 503 indicates the origin or key configuration needs attention. A 404 or HTML page suggests a routing or deployment issue.
6. Sign in to Orbit in the same browser. In ChatGPT Plugins choose Add custom MCP server. Name it Orbit Planner, select Server URL, enter https://stunning-wisp-6b543e.netlify.app/mcp and select OAuth. Use automatic discovery or Dynamic Client Registration (DCR), public client, scope orbit.tasks. Only the exact callback https://chatgpt.com/connector_platform_oauth_redirect is supported. If ChatGPT shows another callback, stop and check issuer discovery. Never use your Orbit key as an OAuth client secret.
7. Review the plugin warning, create the plugin and connect. Approve only a connection you initiated in your account. Select Orbit in a chat. Try “Find my free time next Monday between 08:00 and 22:00 in Orbit.” Then try “Add Gym next Monday from 12:00 to 15:00 in Orbit.” Check the date in Orbit before retrying any failed write. A repeated creation can duplicate a task.

## Access and limits

The server publishes tool definitions publicly. Task operations require a seven-day bearer token. Reconnect after expiry. The tools are get_tasks, get_free_slots, create_task, create_tasks, update_task, edit_task_description, consolidate_tasks and delete_task. Reads are by date or Inbox. Free slots ignore completed and untimed tasks. New timed tasks default to an Android reminder at the start. All-day and Inbox tasks are silent. The alert field gives minutes before the start, from 0 to 1440, or -1 for off. Enable reminders in Orbit Personal and sync your phone. Times use the planner's local wall clock intended for Europe/Berlin. Use 24:00 for an end at midnight. Split overnight blocks. Tool availability and write confirmation depend on the ChatGPT account and client.

Disconnect in ChatGPT when finished. To disable the endpoint remove ORBIT_MCP_ORIGIN and redeploy. Re-enabling it can reactivate unexpired tokens. To invalidate all issued tokens permanently rotate ORBIT_KEY and redeploy, which also signs out web and phone clients. One small used-code marker per successful connection remains in Blobs to prevent replay. The local tests use simulated storage. Live Netlify routing, OAuth interoperability and sync must be verified after deployment.

## Editing and deleting

Read with get_tasks first. Copy the exact id and version for the selected date. Specify scope single for a task or one occurrence. Use series only for an explicitly requested recurring series change. When the task is ambiguous, ask which one. A stale version requires a fresh read and review.

For notes, use `edit_task_description` with the selected id, version, scope and action. For this tool, `scope` can be `single` (this occurrence only), `following` (this and later linked occurrences), or `series` (all linked dates, including earlier ones). A forward edit can return a new series ID. Read the task again before making further changes. Use `replace` with the complete new text, `append` with only the new lines, or `clear` without text. Appending adds a line break if needed. The final description can contain up to 10,000 UTF-16 code units. An unchanged description leaves the occurrence linked. If a save reports a conflict, read again before retrying to avoid duplicate notes. The action returns the updated task, including its description and new version.

After deployment, refresh the Orbit Planner connection in ChatGPT Plugins and start a new conversation. Check that `edit_task_description` appears. The original `update_task` action also accepts `changes.description` for full replacement or an empty string to clear.

update_task takes a changes object. Supported fields are title, date, start and end together, clearTime, alert, description, color, tag, priority and done. Assigning a time to an untimed task defaults to a start reminder. Moving an already timed task preserves its reminder unless you supply alert. Use an empty date for Inbox. Moving to Inbox or clearing time removes the reminder. Omitted fields stay unchanged. Set done to true to complete or false to reopen. Editing a single occurrence detaches it as a new task unless only changing completion. Series edits preserve the existing recurrence dates and individual completion states.

delete_task takes id, version and scope. A single recurring deletion skips that day. A series deletion removes the original recurring task, leaving previously detached tasks alone. A deletion cannot be undone through MCP.

To test after deployment, create a disposable task, read it back, rename it and verify it, then delete it and verify it no longer appears. Never use a real appointment as a test.
