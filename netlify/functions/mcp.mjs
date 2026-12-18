import { getStore } from "@netlify/blobs";
import { serve } from "../../backend/mcp.mjs";
export const config = {
  path: [
    "/mcp",
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/mcp",
    "/.well-known/oauth-authorization-server",
    "/oauth/register",
    "/oauth/authorize",
    "/oauth/token",
  ],
};
export default (req) =>
  serve(
    req,
    () => getStore({ name: "orbit-v1", consistency: "strong" }),
    process.env,
  );
