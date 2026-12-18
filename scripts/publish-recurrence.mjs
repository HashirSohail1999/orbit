import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const origin = git("remote", "get-url", "--push", "origin");
if (
  !/^(?:https:\/\/github\.com\/|git@github\.com:)HashirSohail1999\/orbit(?:\.git)?\/?$/i.test(
    origin,
  ) ||
  git("branch", "--show-current") !== "main" ||
  resolve(git("rev-parse", "--show-toplevel")) !== process.cwd()
)
  throw Error(
    "Expected HashirSohail1999/orbit on main. Nothing staged or pushed.",
  );
const files = [
  "web/app.js",
  "web/index.html",
  "web/styles.css",
  "web/sw.js",
  "web/recurrence.js",
  "scripts/dev.mjs",
  "scripts/publish-recurrence.mjs",
  "backend/mcp-tools.mjs",
  "backend/mcp.mjs",
  "backend/records.mjs",
  "tests/repeat.mjs",
  "tests/offline.mjs",
  "docs/REPEATS.md",
  "android/app/src/main/java/app/orbit/widget/Store.java",
  "android/app/src/main/java/app/orbit/widget/Task.java",
];
console.log("Verified HashirSohail1999/orbit on main");
for (const f of [
  "scripts/check.mjs",
  "tests/test.mjs",
  "tests/offline.mjs",
  "tests/api.mjs",
  "tests/mcp.mjs",
  "tests/repeat.mjs",
])
  execFileSync(process.execPath, [f], { stdio: "inherit" });
console.log(git("status", "--short", "--", ...files));
if (process.argv[2] === "--push") {
  if (git("diff", "--cached", "--name-only"))
    throw Error("Review existing staged changes first.");
  git("add", "--", ...files);
  if (git("diff", "--cached", "--name-only"))
    console.log(
      git(
        "commit",
        "-m",
        "Add custom recurrence controls and matching Orbit MCP support",
        "--",
        ...files,
      ),
    );
  console.log(git("push", "origin", "main"));
} else
  console.log(
    "Checks passed. To commit and push run node scripts/publish-recurrence.mjs --push",
  );
