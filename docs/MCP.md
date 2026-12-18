# Orbit for ChatGPT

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

The server publishes tool definitions publicly. Task operations require a seven-day bearer token. Reconnect after expiry. Only get_tasks, get_free_slots, create_task and create_tasks are available. Reads are by date or Inbox. Free slots ignore completed and untimed tasks. New tasks are single occurrences without alerts. Times use the planner's local wall clock intended for Europe/Berlin. Use 24:00 for an end at midnight. Split overnight blocks. Tool availability and write confirmation depend on the ChatGPT account and client.

Disconnect in ChatGPT when finished. To disable the endpoint remove ORBIT_MCP_ORIGIN and redeploy. Re-enabling it can reactivate unexpired tokens. To invalidate all issued tokens permanently rotate ORBIT_KEY and redeploy, which also signs out web and phone clients. One small used-code marker per successful connection remains in Blobs to prevent replay. The local tests use simulated storage. Live Netlify routing, OAuth interoperability and sync must be verified after deployment.
