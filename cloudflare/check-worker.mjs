import assert from "node:assert/strict";
import worker from "./src/index.js";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const database = {
  prepare(sql) {
    return {
      bind() {
        return {
          run: async () => ({ success: true }),
          first: async () => sql.includes("SELECT 1")
            ? { ready: 1 }
            : {
                user_id: "firebase-user-123",
                display_name: "Maquinista",
                account_type: "user",
                bio: "",
                city: "",
                is_public: 0
              }
        };
      },
      first: async () => ({ ready: 1 })
    };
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

const { publicKey, privateKey } = await generateKeyPair("RS256", { modulusLength: 2048 });
const jwk = await exportJWK(publicKey);
jwk.kid = "capital-do-trem-test-key";
jwk.alg = "RS256";
jwk.use = "sig";
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), {
  status: 200,
  headers: { "content-type": "application/json", "cache-control": "public, max-age=600" }
});

try {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ auth_time: now })
    .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
    .setIssuer("https://securetoken.google.com/capital-do-trem")
    .setAudience("capital-do-trem")
    .setSubject("firebase-user-123")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);

  const authorized = await worker.fetch(
    new Request("https://api.example.test/api/me/profile", {
      headers: {
        authorization: `Bearer ${token}`,
        origin: "https://paixaobruno013-web.github.io"
      }
    }),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(authorized.status, 200);
  assert.equal((await authorized.json()).profile.user_id, "firebase-user-123");
  assert.equal(authorized.headers.get("access-control-allow-origin"), "https://paixaobruno013-web.github.io");

  const adminEscalation = await worker.fetch(
    new Request("https://api.example.test/api/me/profile", {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ account_type: "admin" })
    }),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(adminEscalation.status, 400, "usuário comum não pode promover a própria conta");

  const wrongAudience = await new SignJWT({ auth_time: now })
    .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
    .setIssuer("https://securetoken.google.com/another-project")
    .setAudience("another-project")
    .setSubject("attacker")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);

  const rejected = await worker.fetch(
    new Request("https://api.example.test/api/me/profile", {
      headers: { authorization: `Bearer ${wrongAudience}` }
    }),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(rejected.status, 401);
} finally {
  globalThis.fetch = originalFetch;
}

console.log("Worker Cloudflare: health, D1, CORS e verificação criptográfica de JWT Firebase aprovados.");
