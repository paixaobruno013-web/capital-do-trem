import assert from "node:assert/strict";
import worker from "../cloudflare/src/index.js";
import { exportJWK, generateKeyPair, SignJWT } from "../cloudflare/node_modules/jose/dist/webapi/index.js";

const { publicKey, privateKey } = await generateKeyPair("RS256", { modulusLength: 2048 });
const jwk = await exportJWK(publicKey);
jwk.kid = "capital-do-trem-social-test";
jwk.alg = "RS256";
jwk.use = "sig";
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), {
  status: 200,
  headers: { "content-type": "application/json", "cache-control": "public, max-age=600" }
});

const state = { liked: false, insertedComment: null };
const database = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          first: async () => {
            if (sql.includes("SELECT p.id FROM posts")) return { id: values[0] };
            if (sql.includes("COUNT(*) AS total FROM post_likes")) return { total: 4 };
            if (sql.includes("COUNT(*) AS total FROM post_comments")) return { total: 2 };
            if (sql.includes("SELECT 1 AS liked")) return state.liked ? { liked: 1 } : null;
            if (sql.includes("SELECT display_name FROM profiles")) return { display_name: "Maquinista" };
            return null;
          },
          run: async () => {
            if (sql.includes("INSERT OR IGNORE INTO post_likes")) state.liked = true;
            if (sql.includes("DELETE FROM post_likes")) state.liked = false;
            if (sql.includes("INSERT INTO post_comments")) state.insertedComment = values;
            return { success: true };
          },
          all: async () => ({ results: [{ id: "comment-1", post_id: "post-1", author_id: "author-1", author_name: "Maquinista", content: "Muito bom!", created_at: "2026-12-01T12:00:00.000Z" }] })
        };
      }
    };
  }
};

try {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ auth_time: now })
    .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
    .setIssuer("https://securetoken.google.com/capital-do-trem")
    .setAudience("capital-do-trem")
    .setSubject("user-123")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);

  const malformedLikeId = await worker.fetch(new Request("https://api.example.test/api/posts/%ZZ/like"), { DB: database });
  assert.equal(malformedLikeId.status, 400);
  assert.equal((await malformedLikeId.json()).error, "invalid_post_id");

  const malformedCommentId = await worker.fetch(new Request("https://api.example.test/api/posts/%ZZ/comments"), { DB: database });
  assert.equal(malformedCommentId.status, 400);
  assert.equal((await malformedCommentId.json()).error, "invalid_post_id");

  const social = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like"), { DB: database });
  assert.equal(social.status, 200);
  const anonymousSocialBody = await social.clone().json();
  assert.equal(anonymousSocialBody.liked_by_me, false, "visitante não recebe estado pessoal de curtida");

  const unauthorizedLike = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like", { method: "POST" }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(unauthorizedLike.status, 401);

  const unauthorizedComment = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/comments", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ content: "Comentário sem login" })
  }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(unauthorizedComment.status, 401, "comentário exige autenticação válida");

  const like = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like", { method: "POST", headers: { authorization: `Bearer ${token}` } }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(like.status, 200);
  assert.equal((await like.json()).liked, true);
  assert.equal(state.liked, true);

  const ownLikeState = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like", {
    headers: { authorization: `Bearer ${token}` }
  }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(ownLikeState.status, 200);
  assert.equal((await ownLikeState.json()).liked_by_me, true);

  const unlike = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like", { method: "DELETE", headers: { authorization: `Bearer ${token}` } }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(unlike.status, 200);
  assert.equal((await unlike.json()).liked, false);
  assert.equal(state.liked, false);

  const deletePreflight = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/like", {
    method: "OPTIONS", headers: { origin: "https://paixaobruno013-web.github.io", "access-control-request-method": "DELETE" }
  }), { DB: database });
  assert.equal(deletePreflight.status, 204);
  assert.match(deletePreflight.headers.get("access-control-allow-methods") || "", /\bDELETE\b/);

  const comments = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/comments"), { DB: database });
  assert.equal(comments.status, 200);
  assert.equal((await comments.json()).items.length, 1);

  const invalidComment = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/comments", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: "   " })
  }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(invalidComment.status, 400);

  const comment = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/comments", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: "  Muito bom!  " })
  }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(comment.status, 201);
  const commentBody = await comment.json();
  assert.equal(commentBody.comment.author_id, "user-123");
  assert.equal(commentBody.comment.author_name, "Maquinista");
  assert.equal(commentBody.comment.content, "Muito bom!");
  assert.equal(state.insertedComment[2], "user-123");

  const forgedComment = await worker.fetch(new Request("https://api.example.test/api/posts/post-1/comments", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: "Tentativa", author_id: "admin" })
  }), { DB: database, FIREBASE_PROJECT_ID: "capital-do-trem" });
  assert.equal(forgedComment.status, 400);

  console.log("Cloudflare Feed social: contagem pública, estado pessoal da curtida autenticado, CORS DELETE, rejeição de IDs malformados, curtida/descurtida e autoria dos comentários verificados.");
} finally {
  globalThis.fetch = originalFetch;
}
