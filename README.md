# Orbit · personal planner

[![Download Android APK](https://img.shields.io/badge/Download_Android_APK-0.5.10-bcf684?style=for-the-badge&logo=android&logoColor=white)](https://github.com/HashirSohail1999/orbit/raw/refs/heads/main/downloads/Orbit-Personal.apk)

**Orbit Personal 0.5.10-test · Android 8.0+** · [Direct APK download](https://github.com/HashirSohail1999/orbit/raw/refs/heads/main/downloads/Orbit-Personal.apk) · [SHA-256](downloads/Orbit-Personal.apk.sha256) · [Setup and widgets](android/README.md)

Tap **+** on the widget to open Quick Add at the top of the home screen, above the keyboard. Tap **Details** for the full form. Tap a task to edit it or its circle to complete it. When you change a repeating task’s description on the web or in the widget, you can now update just that task, that task and all following ones, or the entire linked series.

Open the download on your phone. Install Orbit Personal, connect to your own HTTPS planner and sign in there. This is a signed personal test build. The APK contains no account credentials. Android updates require the same signing certificate.


**Start here after extracting the ZIP.** Open the folder containing this README, package.json and netlify.toml in VS Code. This is one project for a single owner. The web app, Android companion, API, tests and deployment configuration belong in the same Git repository.

## 1. Start on Windows

Install [Node.js 22 or 24 LTS](https://nodejs.org/), [Git for Windows](https://git-scm.com/download/win) and [VS Code](https://code.visualstudio.com/). Restart VS Code after installing them. Open Terminal → New Terminal in the project root. Use PowerShell.

```powershell
node --version
git --version
npm.cmd ci
npm.cmd test
npm.cmd start
```

Open [the local planner](http://127.0.0.1:4173). The first start creates a private local key. Copy it from a **second** PowerShell terminal in the same folder.

```powershell
Get-Content -Raw .data/access-key | Set-Clipboard
```

Paste it into Orbit. Try **Gym 25 Dec from 12 to 3 !10m** and press Enter. Reload to check the task. Click the sync indicator for an immediate refresh. Leave the first terminal running. Ctrl+C stops it. Next time just run `npm.cmd start`.

On Linux or macOS use `npm ci`, `npm test`, `npm start` and read .data/access-key privately. Do not double-click web/index.html. It needs the local API. The local server binds only to 127.0.0.1. Its .data folder and browser cache stay on this computer.

## 2. Create the private GitHub repo

1. Visit [github.com/new](https://github.com/new). Select your own account, name the repo **orbit**, choose **Private** and leave README, license and .gitignore unselected. Create it empty.
2. Run the following in the extracted folder. The URL assumes your account is HashirSohail1999. Substitute your actual repository URL if different.

```powershell
git init -b main
git add .
git status --short
```

Review the staged paths. Expect web, android, backend, docs, netlify, scripts, tests, .github and the root configuration files. Stop if local keys, task exports or signing files are staged. The included .gitignore excludes them under their standard names.

```powershell
git commit -m "Initial Orbit planner and Android companion"
git remote add origin https://github.com/HashirSohail1999/orbit.git
git push -u origin main
```

Sign in via Git Credential Manager when prompted. If Git asks about commit identity, configure `git config user.name "Your Name"` and `git config user.email "your GitHub email"` in this repo and retry the commit. If GitHub refuses a workflow push, reconnect Git with permission to push the included workflow.

**On another PC**, install the same tools, then run these commands once.

```powershell
git clone https://github.com/HashirSohail1999/orbit.git
cd orbit
npm.cmd ci
code .
```

Start the local copy for development or use the deployed URL to see your synced tasks. Git carries source code, not your personal schedule. Read [AGENTS.md](AGENTS.md) when handing work to another coding agent.

## 3. Deploy the site and database to Netlify

From the repository root generate a **new production access key**. Store the resulting 64-character string in your password manager. Running the command again creates a different key.

```powershell
npm.cmd run --silent key | Set-Clipboard
```

1. Sign in at [Netlify](https://app.netlify.com/). Choose **Add new project → Import an existing project → GitHub**. Authorize the private orbit repo. Choose main as the production branch.
2. Leave the base directory at the repo root. The included netlify.toml specifies build command `npm run build`, publish directory `web`, functions directory `netlify/functions` and Node 22. Check these values. Dragging just the web folder into Netlify omits the API.
3. Add an environment variable named **ORBIT_KEY** with the generated value. Use the production context, mark it secret if available and include the Functions scope. If scoping is unavailable, use all scopes for this trusted repo. Keep the key out of source, netlify.toml, build logs, URLs and screenshots. If you already deployed, open Project configuration → Environment variables, save the variable and trigger a new production deploy.
4. Open the permanent HTTPS production URL, choose a permanent site name before installing on your phone, and sign in with that same production key. Save the URL alongside the key. The web shell is public. Task access is restricted by the API to holders of the key. This is a personal planner with one shared dataset.
5. The backend uses **Netlify Blobs** as a small JSON database. No SQL, separate database provider or additional access token is required. The first successful write creates the planner entry. Test with one task and open the same URL in a second browser. Sign in, refresh, then confirm the task appears. A local save alone does not prove remote sync.
6. Read [Data, migration and recovery](docs/DATA.md) to bring over existing Orbit tasks. Use a single permanent production URL. A different Netlify site has separate storage. Netlify usage limits and costs depend on your account.

Future pushes to the linked production branch can redeploy the web app. Use a feature branch for experiments. Leave production secrets unavailable to untrusted preview builds.

## 4. Set up Android last

First confirm cross-browser sync. Install the APK linked above, or follow [Android setup](android/README.md) to build your own copy. Enter your own Netlify HTTPS URL at first launch, then enter the production key in Orbit. The app includes widgets, reminders and an optional calendar importer. No APK is built on web pushes. A normal web edit requires a page refresh, not a native rebuild.

## Common fixes

| Symptom | Check |
| --- | --- |
| npm.ps1 is blocked | Use npm.cmd in PowerShell as above. |
| Local page unreachable | Start the server in the correct folder. Use 127.0.0.1 and the printed port. |
| Site says configure ORBIT_KEY | Set exactly 64 lowercase hexadecimal characters without quotes or spaces, include Functions scope, then redeploy. |
| API returns HTML or 404 | Check Netlify's Functions tab for orbit and verify the repository root and netlify.toml. |
| Key rejected | Local and hosted keys are separate. Check the URL, clipboard and password manager. |
| Tasks missing on phone | Open the same production URL. Check the sign-in and sync states in both the planner and companion. |
| Old page after a deploy | Reload online. Export before clearing any site data, particularly when offline edits exist. |

Official references for [Netlify Git deploys](https://docs.netlify.com/start/add-new-site/), [Functions](https://docs.netlify.com/build/functions/get-started/), [environment variables](https://docs.netlify.com/build/configure-builds/environment-variables/) and [Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/).
