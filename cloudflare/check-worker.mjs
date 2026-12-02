import assert from "node:assert/strict";
import worker from "./src/index.js";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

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
  { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" }
);
assert.equal(health.status, 200);
const healthBody = await health.json();
assert.equal(healthBody.database, "reachable");
assert.equal(healthBody.schema, "ready");
assert.equal(healthBody.tables_found, REQUIRED_TABLES.length);

const authMissingHealth = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  { DB: database }
);
assert.equal(authMissingHealth.status, 503);
assert.equal((await authMissingHealth.json()).state, "auth_not_configured");

const noDatabase = await worker.fetch(
  new Request("https://api.example.test/api/health"),
  {}
);
assert.equal(noDatabase.status, 503);

const feedDatabase = {
  prepare(sql) {
    assert.match(sql, /p\.status = 'published'/);
    assert.match(sql, /pr\.is_public = 1/);
    return {
      bind(...values) {
        assert.equal(values.at(-1), 6, "busca uma linha extra para paginação");
        return {
          all: async () => ({
            results: Array.from({ length: 6 }, (_, index) => ({
              id: `post-${index + 1}`,
              author_id: "public-user",
              content: `Publicação ${index + 1}`,
              created_at: `2026-12-01T12:0${index}:00.000Z`,
              display_name: "Maquinista",
              avatar_url: null
            }))
          })
        };
      }
    };
  }
};
const publicFeed = await worker.fetch(
  new Request("https://api.example.test/api/feed?limit=5", {
    headers: { origin: "https://paixaobruno013-web.github.io" }
  }),
  { DB: feedDatabase }
);
assert.equal(publicFeed.status, 200);
const feedBody = await publicFeed.json();
assert.equal(feedBody.items.length, 5);
assert.equal(feedBody.next_cursor.before_id, "post-5");

const oversizedFeed = await worker.fetch(
  new Request("https://api.example.test/api/feed?limit=99"),
  { DB: feedDatabase }
);
assert.equal(oversizedFeed.status, 400);

const publicProfileDatabase = {
  prepare(sql) {
    assert.match(sql, /is_public = 1/);
    return {
      bind(userId) {
        assert.equal(userId, "known-user");
        return {
          first: async () => ({
            user_id: "known-user",
            display_name: "Maquinista Público",
            account_type: "user",
            bio: "Perfil aberto",
            city: "Belo Horizonte"
          })
        };
      }
    };
  }
};
const publicProfile = await worker.fetch(
  new Request("https://api.example.test/api/profiles/known-user"),
  { DB: publicProfileDatabase }
);
assert.equal(publicProfile.status, 200);
assert.equal((await publicProfile.json()).profile.display_name, "Maquinista Público");

const privateProfileDatabase = {
  prepare() {
    return { bind: () => ({ first: async () => null }) };
  }
};
const privateProfile = await worker.fetch(
  new Request("https://api.example.test/api/profiles/private-user"),
  { DB: privateProfileDatabase }
);
assert.equal(privateProfile.status, 404);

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

  const postDatabase = {
    prepare(sql) {
      const normalized = sql.trim().toUpperCase();
      if (normalized.startsWith("INSERT INTO PROFILES")) {
        return {
          bind(userId) {
            assert.equal(userId, "firebase-user-123", "perfil base usa o ID do token validado");
            return { run: async () => ({ success: true }) };
          }
        };
      }
      assert.match(sql, /INSERT INTO posts/);
      assert.match(sql, /'pending'/, "publicações novas entram em análise");
      return {
        bind(id, authorId, content) {
          assert.ok(id.length > 10);
          assert.equal(authorId, "firebase-user-123", "autor vem do token validado");
          assert.equal(content, "Meu primeiro post");
          return { run: async () => ({ success: true }) };
        }
      };
    }
  };
  const createdPost = await worker.fetch(
    new Request("https://api.example.test/api/posts", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ content: "  Meu primeiro post  " })
    }),
    { DB: postDatabase, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(createdPost.status, 201);
  assert.equal((await createdPost.json()).post.status, "pending");

  const forgedAuthorPost = await worker.fetch(
    new Request("https://api.example.test/api/posts", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ content: "Tentativa", author_id: "admin-user" })
    }),
    { DB: postDatabase, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(forgedAuthorPost.status, 400, "cliente não pode escolher o autor");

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

  const ordinaryUserAdminDatabase = {
    prepare(sql) {
      assert.match(sql, /FROM admin_users/i, "a permissão administrativa deve vir da tabela protegida");
      return {
        bind(userId) {
          assert.equal(userId, "firebase-user-123", "a consulta administrativa usa o UID autenticado");
          return { first: async () => null };
        }
      };
    }
  };
  const ordinaryUserAdminAccess = await worker.fetch(
    new Request("https://api.example.test/api/admin/posts?status=pending", {
      headers: { authorization: `Bearer ${token}` }
    }),
    { DB: ordinaryUserAdminDatabase, FIREBASE_PROJECT_ID: "capital-do-trem" }
  );
  assert.equal(ordinaryUserAdminAccess.status, 403, "usuário autenticado comum não pode acessar a fila administrativa");
  assert.equal((await ordinaryUserAdminAccess.json()).error, "admin_forbidden");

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

console.log("Worker Cloudflare: health, schema D1, CORS e verificação criptográfica de JWT Firebase aprovados.");
