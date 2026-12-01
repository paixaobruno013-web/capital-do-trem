import assert from "node:assert/strict";
import worker from "../cloudflare/src/index.js";

const database = {
  prepare(sql) {
    assert.match(sql, /SELECT 1 AS ready/);
    return { first: async () => ({ ready: 1 }) };
  }
};

const health = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database }
);
assert.equal(health.status, 200);
assert.equal((await health.json()).database, "reachable");

const noDatabase = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  {}
);
assert.equal(noDatabase.status, 503);

const unauthenticated = await worker.fetch(
  new Request("https://api.example.test/api/me/profile"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(unauthenticated.status, 401);
assert.equal((await unauthenticated.json()).error, "unauthorized");

const preflight = await worker.fetch(
  new Request("https://api.example.test/api/me/profile", {
    method: "OPTIONS",
    headers: { origin: "https://paixaobruno013-web.github.io" }
  }),
  {}
);
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get("access-control-allow-origin"), "https://paixaobruno013-web.github.io");

const blockedOrigin = await worker.fetch(
  new Request("https://api.example.test/api/me/profile", {
    method: "OPTIONS",
    headers: { origin: "https://evil.example" }
  }),
  {}
);
assert.equal(blockedOrigin.status, 403);

console.log("Worker Cloudflare: health, ausência de D1, bloqueio anônimo e CORS aprovados.");
