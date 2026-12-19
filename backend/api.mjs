import { createHmac, timingSafeEqual } from "node:crypto";
import { valid, exchange } from "./records.mjs";
function equal(a, b) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
const lifetime = 90 * 86400;
const json = (data, status = 200, extra = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
export async function handle(request, storage, key) {
  const url = new URL(request.url),
    path = url.pathname,
    secure = url.protocol === "https:";
  if (!key || !/^[a-f0-9]{64}$/.test(key))
    return json({ error: "Configure ORBIT_KEY and redeploy." }, 503);
  if (!secure && url.hostname !== "127.0.0.1") return json({}, 403);
  const cookieName = secure ? "__Host-orbit" : "orbitDev";
  const cookie = (value, age) => ({
    "Set-Cookie":
      cookieName +
      "=" +
      value +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      age +
      (secure ? "; Secure" : ""),
  });
  const sign = (expires) =>
    createHmac("sha256", key)
      .update(url.host + "|" + expires)
      .digest("hex");
  const post = request.method === "POST";
  if (!post && request.method !== "GET") return json({}, 405);
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== url.origin) ||
    (post && request.headers.get("X-Orbit") !== "1")
  )
    return json({}, 403);
  let data;
  if (post) {
    if (Number(request.headers.get("content-length")) > 400000)
      return json({}, 413);
    try {
      const body = await request.text();
      if (body.length > 300000) return json({}, 413);
      data = JSON.parse(body);
    } catch {
      return json({}, 400);
    }
  }
  if (path === "/api/login" && post) {
    if (typeof data?.key !== "string" || !equal(data.key, key))
      return json({ error: "Incorrect access key." }, 401);
    const exp = Date.now() + lifetime * 1000;
    return json({ ok: true }, 200, cookie(exp + "." + sign(exp), lifetime));
  }
  if (path === "/api/logout" && post) return json({}, 200, cookie("", 0));
  const token =
    (request.headers.get("cookie") || "")
      .split(/;\s*/)
      .find((x) => x.startsWith(cookieName + "="))
      ?.split("=")[1] || "";
  const [expires, mac = ""] = token.split(".");
  if (
    !/^\d{13}$/.test(expires) ||
    Number(expires) <= Date.now() ||
    !equal(mac, sign(expires))
  )
    return json({ error: "Sign in" }, 401);
  if (path === "/api/session") return json({ ok: true });
  if (path !== "/api/tasks") return json({}, 404);
  if (
    post &&
    (!Array.isArray(data) ||
      data.length > 50 ||
      !data.every(
        (x) =>
          valid(x) &&
          JSON.stringify({ ...x, description: undefined }).length < 5000,
      ))
  )
    return json({ error: "Invalid task or date" }, 422);
  try {
    return json({ records: await exchange(storage(), post ? data : []) });
  } catch {
    return json({ error: "Storage unavailable. Please retry." }, 503);
  }
}
