import http from "node:http";
import fs from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { handle } from "../backend/api.mjs";
fs.mkdirSync(".data", { recursive: true, mode: 0o700 });
const local = ".data/access-key",
  file = ".data/tasks.json";
if (!fs.existsSync(local))
  fs.writeFileSync(local, randomBytes(32).toString("hex"), { mode: 0o600 });
const key = fs.readFileSync(local, "utf8").trim();
const store = {
  getWithMetadata() {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, "utf8");
    return {
      data: JSON.parse(raw),
      etag: createHash("sha256").update(raw).digest("hex"),
    };
  },
  setJSON(name, data, condition) {
    const old = this.getWithMetadata();
    if (old ? condition.onlyIfMatch !== old.etag : !condition.onlyIfNew)
      return { modified: false };
    fs.writeFileSync(file + ".tmp", JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
    return { modified: true };
  },
};
const files = new Map([
  ["/styles.css", "text/css; charset=utf-8"],
  ["/fonts/Inter.woff2", "font/woff2"],
  ["/recurrence.js", "text/javascript; charset=utf-8"],
  ["/app.js", "text/javascript; charset=utf-8"],
  ["/", "text/html; charset=utf-8"],
  ["/192.png", "image/png"],
  ["/512.png", "image/png"],
  ["/manifest.webmanifest", "application/manifest+json"],
  ["/sw.js", "text/javascript"],
]);
const port = Number(process.env.PORT || 4173),
  base = "http://127.0.0.1:" + port;
http
  .createServer(async (req, res) => {
    try {
      if (req.headers.host !== new URL(base).host) {
        res.writeHead(403);
        res.end();
        return;
      }
      const url = new URL(req.url, base);
      if (url.origin !== base) throw Error();
      if (files.has(url.pathname)) {
        const body = fs.readFileSync(
          "web" + (url.pathname === "/" ? "/index.html" : url.pathname),
        );
        res.writeHead(200, {
          "Content-Type": files.get(url.pathname),
          "Cache-Control": "no-store",
        });
        res.end(body);
        return;
      }
      if (!url.pathname.startsWith("/api/")) {
        res.writeHead(404);
        res.end();
        return;
      }
      let parts = [],
        size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 400000) throw Error();
        parts.push(part);
      }
      const r = await handle(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: size ? Buffer.concat(parts) : undefined,
        }),
        () => store,
        key,
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(400);
      res.end();
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(
      "Open " +
        base +
        "  |  Local access key saved in .data/access-key (private)",
    ),
  );
