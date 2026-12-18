import { getStore } from "@netlify/blobs";
import { handle } from "../../backend/api.mjs";
export const config = { path: "/api/*" };
export default (request) =>
  handle(
    request,
    () => getStore({ name: "orbit-v1", consistency: "strong" }),
    process.env.ORBIT_KEY,
  );
