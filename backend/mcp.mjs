import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { handle } from "./api.mjs";
import { tools, run } from "./mcp-tools.mjs";
const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
const scope = "orbit.tasks";
const nonce = () => randomBytes(24).toString("hex");
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
};
const json = (data, status = 200, extra = {}) =>
  Response.json(data, { status, headers: { ...headers, ...extra } });
const fail = (error = "invalid_request", status = 400) =>
  json({ error }, status);
const html = (text, extra = {}) =>
  new Response(
    '<!doctype html><meta charset=utf-8><meta name="referrer" content="strict-origin"><meta name=viewport content="width=device-width, initial-scale=1"><title>Orbit approval</title><style>body{background:#101010;color:white;font:18px/1.6 system-ui;max-width:30em;margin:10vh auto;padding:24px}a,h1{color:#c3f779}button{background:#c3f779;border:none;border-radius:12px;padding:14px;font:inherit;cursor:pointer}</style><h1>Orbit Planner</h1>' +
      text,
    {
      headers: {
        ...headers,
        // Form POSTs need a non-null Origin. Never send the authorization query.
        "Referrer-Policy": "strict-origin",
        "Content-Type": "text/html;charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://chatgpt.com",
        ...extra,
      },
    },
  );
export async function serve(req, storage, env) {
  const url = new URL(req.url),
    path = url.pathname,
    base = env.ORBIT_MCP_ORIGIN,
    key = env.ORBIT_KEY;
  if (
    !base ||
    url.origin !== base ||
    url.protocol !== "https:" ||
    !/^[a-f0-9]{64}$/.test(key ?? "")
  )
    return fail("disabled", 503);
  const resource = base + "/mcp",
    meta = base + "/.well-known/oauth-protected-resource/mcp";
  const mac = (s) =>
    createHmac("sha256", key)
      .update("orbit-mcp-v1|" + resource + "|" + s)
      .digest("hex");
  function sign(type, data, seconds) {
    const p = Buffer.from(
      JSON.stringify({ type, data, exp: Date.now() + seconds * 1000 }),
    ).toString("base64url");
    return p + "." + mac(p);
  }
  function verify(token, type) {
    if (
      typeof token !== "string" ||
      !/^[-_A-Za-z0-9]+\.[a-f0-9]{64}$/.test(token)
    )
      return;
    const [p, s] = token.split(".");
    if (!timingSafeEqual(Buffer.from(s), Buffer.from(mac(p)))) return;
    const t = JSON.parse(Buffer.from(p, "base64url"));
    if (t.type === type && t.exp > Date.now()) return t.data;
  }
  const post = req.method === "POST",
    get = req.method === "GET";
  try {
    if (get && path.startsWith("/.well-known/oauth-protected-resource"))
      return json({
        resource,
        authorization_servers: [base],
        scopes_supported: [scope],
        bearer_methods_supported: ["header"],
      });
    if (get && path === "/.well-known/oauth-authorization-server")
      return json({
        issuer: base,
        authorization_endpoint: base + "/oauth/authorize",
        token_endpoint: base + "/oauth/token",
        registration_endpoint: base + "/oauth/register",
        authorization_response_iss_parameter_supported: true,
        token_endpoint_auth_methods_supported: ["none"],
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code"],
        code_challenge_methods_supported: ["S256"],
        scopes_supported: [scope],
      });
    if (!post && !(get && path === "/oauth/authorize"))
      return fail("method_not_allowed", 405, {});
    const body = post ? await req.text() : "";
    if (body.length > 64000) return fail("too_large", 413);
    if (path === "/oauth/register") {
      const r = JSON.parse(body);
      if (
        !Array.isArray(r.redirect_uris) ||
        r.redirect_uris.length !== 1 ||
        r.redirect_uris[0] !== callback
      )
        return fail("invalid_redirect_uri");
      return json(
        {
          client_id: sign("client", nonce(), 31536000),
          redirect_uris: [callback],
          token_endpoint_auth_method: "none",
          grant_types: ["authorization_code"],
          response_types: ["code"],
          scope,
        },
        201,
      );
    }
    const form = new URLSearchParams(body);
    if (path === "/oauth/authorize") {
      if (get) {
        const p = Object.fromEntries(url.searchParams);
        if (
          !verify(p.client_id, "client") ||
          p.response_type !== "code" ||
          p.redirect_uri !== callback ||
          !p.state ||
          p.state.length > 4096 ||
          p.code_challenge_method !== "S256" ||
          !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge ?? "") ||
          (p.resource && p.resource !== resource) ||
          (p.scope && p.scope.trim() !== scope)
        )
          return fail();
        const csrf = nonce(),
          ticket = sign(
            "consent-v2",
            {
              csrf,
              state: p.state,
              client: p.client_id,
              challenge: p.code_challenge,
            },
            600,
          );
        return html(
          '<p>Allow ChatGPT to read, create, update and delete your tasks (including recurring series) for 7 days?</p><p>Only approve if you just started this connection in your own ChatGPT account. Close this tab to cancel.</p><p>First <a href="/" target="_blank" rel="noopener">open Orbit and sign in</a> in this browser, then return here.</p><form method="post" action="/oauth/authorize"><input type="hidden" name="ticket" value="' +
            ticket +
            '"><button>Allow ChatGPT for 7 days</button></form>',
          {
            "Set-Cookie":
              "__Host-orbitConsent=" +
              csrf +
              "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=600",
          },
        );
      }
      const grant = verify(form.get("ticket"), "consent-v2");
      if (!grant) return fail("approval_invalid_or_expired", 403);
      if (req.headers.get("origin") !== base)
        return fail("approval_origin_mismatch", 403);
      if (
        !(req.headers.get("cookie") || "")
          .split(/;\s*/)
          .includes("__Host-orbitConsent=" + grant.csrf)
      )
        return fail("approval_cookie_missing_or_replaced", 403);
      const session = await handle(
        new Request(base + "/api/session", {
          headers: { cookie: req.headers.get("cookie") },
        }),
        storage,
        key,
      );
      if (!session.ok)
        return html(
          'Please <a href="/" target="_blank" rel="noopener">sign in to Orbit</a> first. Then go back and approve again.',
        );
      const code = sign(
        "code-v2",
        { id: nonce(), client: grant.client, challenge: grant.challenge },
        120,
      );
      return new Response(null, {
        status: 303,
        headers: {
          ...headers,
          Location:
            callback +
            "?" +
            new URLSearchParams({ code, state: grant.state, iss: base }),
          "Set-Cookie":
            "__Host-orbitConsent=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
        },
      });
    }
    if (path === "/oauth/token") {
      const c = verify(form.get("code"), "code-v2"),
        v = form.get("code_verifier") || "";
      if (
        !c ||
        form.get("client_id") !== c.client ||
        form.get("grant_type") !== "authorization_code" ||
        form.get("redirect_uri") !== callback ||
        (form.has("resource") && form.get("resource") !== resource) ||
        !/^[a-zA-Z0-9._~-]{43,128}$/.test(v) ||
        createHash("sha256").update(v).digest("base64url") !== c.challenge
      )
        return fail("invalid_grant");
      const used = await storage().setJSON("oauth-used/" + c.id, Date.now(), {
        onlyIfNew: true,
      });
      if (!used.modified) return fail("invalid_grant");
      const expires_in = 604800;
      return json({
        access_token: sign(
          "access-v2",
          { client: c.client, id: nonce() },
          expires_in,
        ),
        token_type: "Bearer",
        scope,
        expires_in,
      });
    }
    if (path !== "/mcp") return fail("not_found", 404);
    const origin = req.headers.get("origin");
    if (origin && origin !== base && origin !== "https://chatgpt.com")
      return fail("forbidden", 403);
    const m = JSON.parse(body),
      id = m?.id ?? null;
    const reply = (result) => json({ jsonrpc: "2.0", id, result });
    const error = (code, message) =>
      json({ jsonrpc: "2.0", id, error: { code, message } });
    if (m?.jsonrpc !== "2.0" || typeof m.method !== "string")
      return error(-32600, "Invalid request");
    if (m.method.startsWith("notifications/"))
      return new Response(null, { status: 202 });
    if (m.method === "initialize") {
      const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
      return reply({
        protocolVersion: versions.includes(m.params?.protocolVersion)
          ? m.params.protocolVersion
          : versions[0],
        capabilities: { tools: {} },
        serverInfo: { name: "orbit", version: "0.6.0" },
      });
    }
    if (m.method === "ping") return reply({});
    if (m.method === "tools/list") return reply({ tools });
    if (m.method !== "tools/call") return error(-32601, "Method not found");
    const token = req.headers
      .get("authorization")
      ?.match(/^Bearer (\S+)$/i)?.[1];
    if (!verify(token, "access-v2"))
      return json({ error: "unauthorized" }, 401, {
        "WWW-Authenticate":
          'Bearer resource_metadata="' + meta + '", scope="' + scope + '"',
      });
    try {
      const value = await run(
        storage(),
        m.params?.name,
        m.params?.arguments ?? {},
      );
      return reply({
        content: [{ type: "text", text: JSON.stringify(value) }],
      });
    } catch (e) {
      return reply({
        isError: true,
        content: [
          {
            type: "text",
            text: /^(Check task fields|Concurrent edit|Task changed|Recurring task|Description exceeds)/.test(
              e.message,
            )
              ? e.message
              : "Storage unavailable. Check your planner before retrying.",
          },
        ],
      });
    }
  } catch (e) {
    return e instanceof SyntaxError ? fail() : fail("server_error", 503);
  }
}
