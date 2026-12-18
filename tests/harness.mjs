import { handle } from "../backend/api.mjs";
export const key = "a".repeat(64);
export function createStore() {
  let revision = 0,
    data;
  return {
    async getWithMetadata() {
      return revision ? { data, etag: String(revision) } : null;
    },
    async setJSON(name, rows, opts) {
      if (revision ? opts.onlyIfMatch !== String(revision) : !opts.onlyIfNew)
        return { modified: false };
      data = rows;
      revision++;
      return { modified: true };
    },
  };
}
export const DB = createStore();
export const login = (secret = key) =>
  handle(
    new Request("https://local.test/api/login", {
      method: "POST",
      headers: { "X-Orbit": "1" },
      body: JSON.stringify({ key: secret }),
    }),
    () => DB,
    key,
  );
export const cookie = (await login()).headers.get("set-cookie").split(";")[0];
export default {
  fetch(req, { DB }) {
    req.headers.set("Cookie", cookie);
    return handle(req, () => DB, key);
  },
};
