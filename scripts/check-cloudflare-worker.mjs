import assert from "node:assert/strict";
import worker from "../cloudflare/src/index.js";

const REQUIRED_TABLES = [
  "profiles", "admin_users", "artists", "events", "posts", "site_settings",
  "songs", "song_likes", "song_comments", "chat_messages", "private_conversations",
  "private_messages", "private_blocks", "admin_stories", "user_stories", "playlists",
  "playlist_songs", "post_likes", "post_comments", "saved_posts", "post_mentions",
  "chat_group_members", "app_installations", "user_presence", "calls",
  "call_participants", "call_invites", "private_gallery_items", "supporter_media",
  "discussion_topics", "discussion_topic_members", "discussion_topic_messages"
];

const database = {
  prepare(sql) {
    if (sql.includes("sqlite_master")) {
      return { bind: (...names) => ({ all: async () => ({ results: names.map(name => ({ name })) }) }) };
    }
    assert.match(sql, /SELECT 1 AS ready/);
    return { first: async () => ({ ready: 1 }) };
  }
};

const health = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(health.status, 200);
const healthBody = await health.json();
assert.equal(healthBody.database, "reachable");
assert.equal(healthBody.schema, "ready");
assert.equal(healthBody.tables_found, 32);
assert.equal(healthBody.tables_expected, 32);

const authMissingHealth = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database }
);
assert.equal(authMissingHealth.status, 503);
assert.equal((await authMissingHealth.json()).state, "auth_not_configured");

const incompleteDatabase = {
  prepare(sql) {
    if (sql.includes("sqlite_master")) {
      return { bind: (...names) => ({ all: async () => ({ results: names.slice(0, 31).map(name => ({ name })) }) }) };
    }
    return { first: async () => ({ ready: 1 }) };
  }
};
const incompleteHealth = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: incompleteDatabase }
);
assert.equal(incompleteHealth.status, 503);
assert.equal((await incompleteHealth.json()).state, "schema_not_ready");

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

const catalogQueries = [];
const catalogDatabase = {
  prepare(sql) {
    catalogQueries.push(sql);
    return { bind: (limit) => ({ all: async () => ({ results: [{ id: "item-1" }] }) }) };
  }
};
for (const kind of ["artists", "events", "songs"]) {
  const response = await worker.fetch(
    new Request("https://api.example.test/api/catalog/" + kind + "?limit=12"),
    { DB: catalogDatabase }
  );
  assert.equal(response.status, 200, kind + " catalog must be public");
  assert.equal((await response.json()).items.length, 1);
  assert.match(catalogQueries.at(-1), /status = 'published'/);
}
assert.doesNotMatch(catalogQueries[2], /storage_path|media_url/i, "public song catalog must not expose storage locations");
const invalidCatalogLimit = await worker.fetch(
  new Request("https://api.example.test/api/catalog/songs?limit=99"),
  { DB: catalogDatabase }
);
assert.equal(invalidCatalogLimit.status, 400);
const catalogMethod = await worker.fetch(
  new Request("https://api.example.test/api/catalog/songs", { method: "POST" }),
  { DB: catalogDatabase }
);
assert.equal(catalogMethod.status, 405);

const storyQueries = [];
const storyDatabase = {
  prepare(sql) {
    storyQueries.push(sql);
    return { bind: (limit) => ({ all: async () => ({ results: [{ id: "story-1", story_kind: "user" }] }) }) };
  }
};
const publicStories = await worker.fetch(
  new Request("https://api.example.test/api/stories?limit=12"),
  { DB: storyDatabase }
);
assert.equal(publicStories.status, 200, "active Stories must be publicly readable");
assert.equal((await publicStories.json()).items.length, 1);
assert.match(storyQueries[0], /p\.is_public = 1/);
assert.match(storyQueries[0], /s\.expires_at > strftime/);
assert.match(storyQueries[0], /a\.published = 1/);
assert.match(storyQueries[0], /a\.expires_at > strftime/);
assert.match(storyQueries[0], /UNION ALL/);
assert.equal(storyQueries.length, 1);
const invalidStoryLimit = await worker.fetch(
  new Request("https://api.example.test/api/stories?limit=99"),
  { DB: storyDatabase }
);
assert.equal(invalidStoryLimit.status, 400);
const storyMethod = await worker.fetch(
  new Request("https://api.example.test/api/stories", { method: "POST" }),
  { DB: storyDatabase }
);
assert.equal(storyMethod.status, 405);

const chatUnauthenticated = await worker.fetch(
  new Request("https://api.example.test/api/chat/messages"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(chatUnauthenticated.status, 401);
assert.equal((await chatUnauthenticated.json()).error, "unauthorized");

for (const [path, method] of [
  ["/api/private/conversations", "GET"],
  ["/api/private/conversations", "POST"],
  ["/api/private/conversations/conv-1", "PATCH"],
  ["/api/private/conversations/conv-1/messages", "GET"],
  ["/api/private/blocks/user-2", "POST"],
  ["/api/private/blocks/user-2", "DELETE"]
]) {
  const response = await worker.fetch(
    new Request("https://api.example.test" + path, {
      method,
      headers: method === "GET" ? {} : { "content-type": "application/json" },
      ...(method === "POST" ? { body: JSON.stringify({ recipient_id: "user-2" }) } : {}),
      ...(method === "PATCH" ? { body: JSON.stringify({ status: "accepted" }) } : {})
    }),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(response.status, 401, path + " must require Firebase authentication");
  assert.equal((await response.json()).error, "unauthorized");
}

for (const [path, method] of [
  ["/api/me/posts", "GET"],
  ["/api/me/saved-posts", "GET"],
  ["/api/me/saved-posts", "POST"],
  ["/api/me/saved-posts/post-1", "POST"],
  ["/api/me/saved-posts/post-1", "DELETE"],
  ["/api/me/playlists", "GET"],
  ["/api/me/playlists", "POST"],
  ["/api/me/playlists/playlist-1", "GET"],
  ["/api/me/playlists/playlist-1", "DELETE"],
  ["/api/me/playlists/playlist-1/songs/song-1", "POST"],
  ["/api/me/playlists/playlist-1/songs/song-1", "DELETE"]
]) {
  const response = await worker.fetch(
    new Request("https://api.example.test" + path, {
      method,
      ...(method === "POST" ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Favoritas" }) } : {})
    }),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(response.status, 401, path + " must require Firebase authentication");
  assert.equal((await response.json()).error, "unauthorized");
}

const adminListUnauthenticated = await worker.fetch(
  new Request("https://api.example.test/api/admin/posts?status=pending"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(adminListUnauthenticated.status, 401);
assert.equal((await adminListUnauthenticated.json()).error, "unauthorized");

for (const queue of ["artists", "events", "songs"]) {
  const denied = await worker.fetch(
    new Request("https://api.example.test/api/admin/" + queue + "?status=pending"),
    { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(denied.status, 401, queue + " queue must require Firebase authentication");
  assert.equal((await denied.json()).error, "unauthorized");
}

const adminModerationUnauthenticated = await worker.fetch(
  new Request("https://api.example.test/api/admin/posts/post-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "published" })
  }),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(adminModerationUnauthenticated.status, 401);
assert.equal((await adminModerationUnauthenticated.json()).error, "unauthorized");

const unsupportedAdminMethod = await worker.fetch(
  new Request("https://api.example.test/api/admin/posts", { method: "DELETE" }),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(unsupportedAdminMethod.status, 405);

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

// Produção não pode encaminhar tráfego ao D1 sem o limitador configurado.
const missingLimiter = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem", APP_ENV: "production" }
);
assert.equal(missingLimiter.status, 503);
assert.equal((await missingLimiter.json()).error, "rate_limiter_not_configured");

let limiterKey = null;
const allowingLimiter = {
  limit: async ({ key }) => {
    limiterKey = key;
    return { success: true };
  }
};
const limitedHealth = await worker.fetch(
  new Request("https://api.example.test/api/health", {
    headers: { "cf-connecting-ip": "203.0.113.10" }
  }),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem", APP_ENV: "production", API_RATE_LIMITER: allowingLimiter }
);
assert.equal(limitedHealth.status, 200);
assert.equal(limiterKey, "203.0.113.10");
assert.equal((await limitedHealth.json()).rate_limiting, "configured");

const denyingLimiter = { limit: async () => ({ success: false }) };
const deniedByRateLimit = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem", APP_ENV: "production", API_RATE_LIMITER: denyingLimiter }
);
assert.equal(deniedByRateLimit.status, 429);
assert.equal(deniedByRateLimit.headers.get("retry-after"), "60");
assert.equal((await deniedByRateLimit.json()).error, "rate_limited");

const failedLimiter = { limit: async () => { throw new Error("simulated limiter failure"); } };
const limiterFailure = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem", APP_ENV: "production", API_RATE_LIMITER: failedLimiter }
);
assert.equal(limiterFailure.status, 503);
assert.equal((await limiterFailure.json()).error, "rate_limiter_unavailable");

console.log("Worker Cloudflare: saúde, 32 tabelas D1, autenticação, rate limiting fail-closed, rotas protegidas, Stories, catálogos e CORS aprovados.");
