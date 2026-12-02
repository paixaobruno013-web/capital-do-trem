import { createRemoteJWKSet, jwtVerify } from "jose";

const ALLOWED_ORIGINS = new Set([
  "https://paixaobruno013-web.github.io",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost"
]);

function responseHeaders(request) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "vary": "Origin"
  });
  const origin = request.headers.get("origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-methods", "GET, POST, PATCH, DELETE, OPTIONS");
    headers.set("access-control-allow-headers", "Authorization, Content-Type");
    headers.set("access-control-max-age", "600");
  }
  return headers;
}
const REQUIRED_TABLES = [
  "profiles", "admin_users", "artists", "events", "posts", "site_settings",
  "songs", "song_likes", "song_comments", "chat_messages", "private_conversations",
  "private_messages", "private_blocks", "admin_stories", "user_stories", "playlists",
  "playlist_songs", "post_likes", "post_comments", "saved_posts", "post_mentions",
  "chat_group_members", "app_installations", "user_presence", "calls",
  "call_participants", "call_invites", "private_gallery_items", "supporter_media",
  "discussion_topics", "discussion_topic_members", "discussion_topic_messages"
];

const FIREBASE_ISSUER = (projectId) => `https://securetoken.google.com/${projectId}`;
const FIREBASE_KEYS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

function json(body, status = 200, request = new Request("https://localhost")) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(request) });
}

function getBearerToken(request) {
  const value = request.headers.get("authorization") || "";
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/i.exec(value);
  return match?.[1] && match[1].length <= 8192 ? match[1] : null;
}

async function authenticate(request, env) {
  const projectId = env.FIREBASE_PROJECT_ID;
  const token = getBearerToken(request);
  if (!projectId || !token) return null;

  try {
    const { payload } = await jwtVerify(token, FIREBASE_KEYS, {
      algorithms: ["RS256"],
      issuer: FIREBASE_ISSUER(projectId),
      audience: projectId,
      requiredClaims: ["sub", "iat", "exp", "auth_time"]
    });
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.sub !== "string" || payload.sub.length < 1 || payload.sub.length > 128) return null;
    if (typeof payload.iat !== "number" || payload.iat > now + 60) return null;
    if (typeof payload.auth_time !== "number" || payload.auth_time > now + 60) return null;
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

function validProfileInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const allowed = new Set(["display_name", "bio", "city", "is_public"]);
  return Object.keys(value).every((key) => allowed.has(key)) &&
    (value.display_name === undefined || (typeof value.display_name === "string" && value.display_name.trim().length <= 80)) &&
    (value.bio === undefined || (typeof value.bio === "string" && value.bio.length <= 500)) &&
    (value.city === undefined || (typeof value.city === "string" && value.city.length <= 100)) &&
    (value.is_public === undefined || typeof value.is_public === "boolean") &&
    Object.keys(value).length > 0;
}

async function readJson(request, maxBytes = 4096) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes || !request.body) return null;

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { return null; }
}

async function playlistsRoute(request, env, user, playlistId = null, songId = null) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!playlistId && request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT p.id, p.name, p.created_at, p.updated_at,
              COUNT(CASE WHEN s.status = 'published' THEN 1 END) AS song_count
         FROM playlists p
         LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
         LEFT JOIN songs s ON s.id = ps.song_id
        WHERE p.user_id = ?
        GROUP BY p.id
        ORDER BY p.updated_at DESC, p.id DESC LIMIT 50`
    ).bind(user.userId).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }
  if (!playlistId && request.method === "POST") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 2048);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || typeof body.name !== "string" ||
        body.name.trim().length < 1 || body.name.trim().length > 60) {
      return json({ error: "invalid_playlist_payload" }, 400, request);
    }
    const id = crypto.randomUUID();
    try {
      await env.DB.prepare("INSERT INTO playlists (id, user_id, name) VALUES (?, ?, ?)")
        .bind(id, user.userId, body.name.trim()).run();
    } catch {
      return json({ error: "playlist_name_already_exists" }, 409, request);
    }
    return json({ playlist: { id, user_id: user.userId, name: body.name.trim() } }, 201, request);
  }
  if (!playlistId || playlistId.length > 128 || playlistId.includes("/")) {
    return json({ error: "invalid_playlist_id" }, 400, request);
  }
  const owned = await env.DB.prepare("SELECT id FROM playlists WHERE id = ? AND user_id = ? LIMIT 1")
    .bind(playlistId, user.userId).first();
  if (!owned) return json({ error: "playlist_not_found" }, 404, request);

  if (!songId && request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM playlists WHERE id = ? AND user_id = ?")
      .bind(playlistId, user.userId).run();
    return json({ playlist_id: playlistId, deleted: true }, 200, request);
  }
  if (!songId && request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT s.id, s.title, s.artist_name, s.producer_name, s.description,
              ps.position, ps.added_at
         FROM playlist_songs ps
         INNER JOIN songs s ON s.id = ps.song_id AND s.status = 'published'
        WHERE ps.playlist_id = ?
        ORDER BY ps.position ASC, ps.added_at ASC LIMIT 100`
    ).bind(playlistId).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }
  if (!songId || songId.length > 128 || songId.includes("/")) {
    return json({ error: "invalid_song_id" }, 400, request);
  }
  if (request.method === "POST") {
    const song = await env.DB.prepare("SELECT id FROM songs WHERE id = ? AND status = 'published' LIMIT 1")
      .bind(songId).first();
    if (!song) return json({ error: "published_song_not_found" }, 404, request);
    const positionRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM playlist_songs WHERE playlist_id = ?"
    ).bind(playlistId).first();
    await env.DB.prepare("INSERT OR IGNORE INTO playlist_songs (playlist_id, song_id, position) VALUES (?, ?, ?)")
      .bind(playlistId, songId, Number(positionRow?.next_position || 0)).run();
    await env.DB.prepare("UPDATE playlists SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?")
      .bind(playlistId).run();
    return json({ playlist_id: playlistId, song_id: songId, added: true }, 200, request);
  }
  if (request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?")
      .bind(playlistId, songId).run();
    await env.DB.prepare("UPDATE playlists SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?")
      .bind(playlistId).run();
    return json({ playlist_id: playlistId, song_id: songId, removed: true }, 200, request);
  }
  return json({ error: "method_not_allowed" }, 405, request);
}

async function myPostsRoute(request, env, user) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, request);
  const rawLimit = new URL(request.url).searchParams.get("limit") || "30";
  if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
    return json({ error: "invalid_limit" }, 400, request);
  }
  const result = await env.DB.prepare(
    `SELECT id, author_id, content, status, created_at
       FROM posts
      WHERE author_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?`
  ).bind(user.userId, Number(rawLimit)).all();
  return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
}

async function savedPostsRoute(request, env, user, postId = null) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!postId && request.method === "GET") {
    const rawLimit = new URL(request.url).searchParams.get("limit") || "30";
    if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
      return json({ error: "invalid_limit" }, 400, request);
    }
    const result = await env.DB.prepare(
      `SELECT p.id, p.author_id, p.content, p.created_at,
              pr.display_name, pr.avatar_url, sp.created_at AS saved_at
         FROM saved_posts sp
         INNER JOIN posts p ON p.id = sp.post_id AND p.status = 'published'
         INNER JOIN profiles pr ON pr.user_id = p.author_id AND pr.is_public = 1
        WHERE sp.user_id = ?
        ORDER BY sp.created_at DESC, p.id DESC LIMIT ?`
    ).bind(user.userId, Number(rawLimit)).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }
  if (!postId || postId.length > 128 || postId.includes("/")) return json({ error: "invalid_post_id" }, 400, request);
  if (request.method === "POST") {
    const post = await env.DB.prepare(
      `SELECT p.id FROM posts p
         INNER JOIN profiles pr ON pr.user_id = p.author_id
        WHERE p.id = ? AND p.status = 'published' AND pr.is_public = 1 LIMIT 1`
    ).bind(postId).first();
    if (!post) return json({ error: "post_not_found" }, 404, request);
    await env.DB.prepare("INSERT OR IGNORE INTO saved_posts (user_id, post_id) VALUES (?, ?)")
      .bind(user.userId, postId).run();
    return json({ post_id: postId, saved: true }, 200, request);
  }
  if (request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM saved_posts WHERE user_id = ? AND post_id = ?")
      .bind(user.userId, postId).run();
    return json({ post_id: postId, saved: false }, 200, request);
  }
  return json({ error: "method_not_allowed" }, 405, request);
}

async function publicStoriesRoute(request, env) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  const rawLimit = new URL(request.url).searchParams.get("limit") || "30";
  if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
    return json({ error: "invalid_limit" }, 400, request);
  }
  const limit = Number(rawLimit);
  const result = await env.DB.prepare(
    `SELECT id, author_id, display_name, username, avatar_url, media_url,
            media_type, caption, created_at, expires_at, story_kind
       FROM (
         SELECT s.id, s.author_id, s.display_name, s.username, s.avatar_url,
                s.media_url, s.media_type, s.caption, s.created_at, s.expires_at,
                'user' AS story_kind
           FROM user_stories s
           INNER JOIN profiles p ON p.user_id = s.author_id
          WHERE p.is_public = 1 AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
         UNION ALL
         SELECT a.id, a.created_by AS author_id, 'Capital do Trem' AS display_name,
                '' AS username, NULL AS avatar_url, a.media_url, a.media_type,
                a.caption, a.created_at, a.expires_at, 'admin' AS story_kind
           FROM admin_stories a
          WHERE a.published = 1 AND a.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')
       )
      ORDER BY created_at DESC, id DESC LIMIT ?`
  ).bind(limit).all();
  return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
}

async function publicFeedRoute(request, env) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);

  const url = new URL(request.url);
  const rawLimit = url.searchParams.get("limit") || "20";
  if (!/^[0-9]{1,2}$/.test(rawLimit)) return json({ error: "invalid_limit" }, 400, request);
  const limit = Number(rawLimit);
  if (limit < 1 || limit > 30) return json({ error: "invalid_limit" }, 400, request);

  const before = url.searchParams.get("before");
  const beforeId = url.searchParams.get("before_id");
  if ((before && !beforeId) || (!before && beforeId)) return json({ error: "invalid_cursor" }, 400, request);
  if (before && (before.length > 40 || !Number.isFinite(Date.parse(before)) || beforeId.length > 128)) {
    return json({ error: "invalid_cursor" }, 400, request);
  }

  const cursorDate = before || null;
  const cursorId = beforeId || null;
  const result = await env.DB.prepare(
    `SELECT p.id, p.author_id, p.content, p.created_at,
            pr.display_name, pr.avatar_url
       FROM posts p
       INNER JOIN profiles pr ON pr.user_id = p.author_id
      WHERE p.status = 'published'
        AND pr.is_public = 1
        AND (? IS NULL OR p.created_at < ? OR (p.created_at = ? AND p.id < ?))
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ?`
  ).bind(cursorDate, cursorDate, cursorDate, cursorId, limit + 1).all();

  const rows = Array.isArray(result?.results) ? result.results : [];
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return json({
    items,
    next_cursor: hasMore && last ? { before: last.created_at, before_id: last.id } : null
  }, 200, request);
}

async function createPostRoute(request, env, user) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "content_type_must_be_json" }, 415, request);
  }

  const body = await readJson(request, 8192);
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 1 || Object.keys(body)[0] !== "content" ||
      typeof body.content !== "string") {
    return json({ error: "invalid_post_payload" }, 400, request);
  }

  const content = body.content.trim();
  if (content.length < 1 || content.length > 1500) return json({ error: "invalid_post_content" }, 400, request);

  await env.DB.prepare(
    "INSERT INTO profiles (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING"
  ).bind(user.userId).run();

  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO posts (id, author_id, content, status) VALUES (?, ?, ?, 'pending')"
  ).bind(id, user.userId, content).run();

  return json({ post: { id, content, status: "pending" } }, 201, request);
}

async function postSocialRoute(request, env, postId, user = null) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!postId || postId.length > 128 || postId.includes("/")) {
    return json({ error: "invalid_post_id" }, 400, request);
  }

  const post = await env.DB.prepare(
    "SELECT p.id FROM posts p INNER JOIN profiles pr ON pr.user_id = p.author_id WHERE p.id = ? AND p.status = 'published' AND pr.is_public = 1"
  ).bind(postId).first();
  if (!post) return json({ error: "post_not_found" }, 404, request);

  if (request.method === "GET") {
    const [likes, comments, ownLike] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM post_likes WHERE post_id = ?").bind(postId).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM post_comments WHERE post_id = ?").bind(postId).first(),
      user
        ? env.DB.prepare("SELECT 1 AS liked FROM post_likes WHERE post_id = ? AND user_id = ?").bind(postId, user.userId).first()
        : Promise.resolve(null)
    ]);
    return json({
      post_id: postId,
      like_count: Number(likes?.total || 0),
      comment_count: Number(comments?.total || 0),
      liked_by_me: Boolean(ownLike)
    }, 200, request);
  }

  if (!user) return json({ error: "unauthorized" }, 401, request);

  if (request.method === "POST") {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)"
    ).bind(postId, user.userId).run();
    return json({ post_id: postId, liked: true }, 200, request);
  }

  if (request.method === "DELETE") {
    await env.DB.prepare(
      "DELETE FROM post_likes WHERE post_id = ? AND user_id = ?"
    ).bind(postId, user.userId).run();
    return json({ post_id: postId, liked: false }, 200, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

async function postCommentsRoute(request, env, postId, user = null) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!postId || postId.length > 128 || postId.includes("/")) {
    return json({ error: "invalid_post_id" }, 400, request);
  }

  const post = await env.DB.prepare(
    "SELECT p.id FROM posts p INNER JOIN profiles pr ON pr.user_id = p.author_id WHERE p.id = ? AND p.status = 'published' AND pr.is_public = 1"
  ).bind(postId).first();
  if (!post) return json({ error: "post_not_found" }, 404, request);

  if (request.method === "GET") {
    const rawLimit = new URL(request.url).searchParams.get("limit") || "30";
    if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
      return json({ error: "invalid_limit" }, 400, request);
    }
    const result = await env.DB.prepare(
      "SELECT id, post_id, author_id, author_name, content, created_at FROM post_comments WHERE post_id = ? ORDER BY created_at ASC, id ASC LIMIT ?"
    ).bind(postId, Number(rawLimit)).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }

  if (request.method === "POST") {
    if (!user) return json({ error: "unauthorized" }, 401, request);
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 4096);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || Object.keys(body)[0] !== "content" ||
        typeof body.content !== "string") {
      return json({ error: "invalid_comment_payload" }, 400, request);
    }
    const content = body.content.trim();
    if (!content || content.length > 1000) return json({ error: "invalid_comment_content" }, 400, request);

    await env.DB.prepare("INSERT INTO profiles (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING")
      .bind(user.userId).run();
    const profile = await env.DB.prepare("SELECT display_name FROM profiles WHERE user_id = ?")
      .bind(user.userId).first();
    const id = crypto.randomUUID();
    const authorName = String(profile?.display_name || "Usuário Uai").slice(0, 80);
    await env.DB.prepare(
      "INSERT INTO post_comments (id, post_id, author_id, author_name, content) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, postId, user.userId, authorName, content).run();
    return json({
      comment: { id, post_id: postId, author_id: user.userId, author_name: authorName, content }
    }, 201, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

async function publicCatalogRoute(request, env, kind) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  const rawLimit = new URL(request.url).searchParams.get("limit") || "20";
  if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 30) {
    return json({ error: "invalid_limit" }, 400, request);
  }
  const catalog = {
    artists: {
      sql: "SELECT id, user_id, artist_name, style, city, instagram, youtube, bio, photo_url, created_at FROM artists WHERE status = 'published' ORDER BY created_at DESC, id DESC LIMIT ?"
    },
    events: {
      sql: "SELECT id, title, event_date, event_time, address, category, description, contact, poster_url, created_at FROM events WHERE status = 'published' ORDER BY event_date ASC, event_time ASC, id ASC LIMIT ?"
    },
    songs: {
      // Metadata only: storage_path and playback URLs are never exposed.
      sql: "SELECT id, title, artist_name, producer_name, description, created_at FROM songs WHERE status = 'published' ORDER BY created_at DESC, id DESC LIMIT ?"
    }
  }[kind];
  if (!catalog) return json({ error: "catalog_not_found" }, 404, request);
  const result = await env.DB.prepare(catalog.sql).bind(Number(rawLimit)).all();
  return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
}

async function groupChatRoute(request, env, user) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);

  // Ler mensagens não deve gravar presença/participação a cada atualização do chat.
  if (request.method === "GET") {
    const rawLimit = new URL(request.url).searchParams.get("limit") || "40";
    if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
      return json({ error: "invalid_limit" }, 400, request);
    }
    const result = await env.DB.prepare(
      `SELECT m.id, m.author_id, m.author_name, m.content, m.created_at,
              m.author_avatar_type, m.author_avatar_url
         FROM chat_messages m
         INNER JOIN chat_group_members gm ON gm.user_id = m.author_id AND gm.left_at IS NULL
        ORDER BY m.created_at DESC, m.id DESC LIMIT ?`
    ).bind(Number(rawLimit)).all();
    const items = Array.isArray(result?.results) ? result.results.reverse() : [];
    return json({ items }, 200, request);
  }

  if (request.method === "POST") {
    await env.DB.prepare(
      "INSERT INTO chat_group_members (user_id) VALUES (?) ON CONFLICT(user_id) DO UPDATE SET left_at = NULL"
    ).bind(user.userId).run();

    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 4096);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || Object.keys(body)[0] !== "content" ||
        typeof body.content !== "string") {
      return json({ error: "invalid_message_payload" }, 400, request);
    }
    const content = body.content.trim();
    if (!content || content.length > 1000) return json({ error: "invalid_message_content" }, 400, request);

    await env.DB.prepare(
      "INSERT INTO profiles (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING"
    ).bind(user.userId).run();
    const profile = await env.DB.prepare(
      "SELECT display_name, avatar_type, avatar_url FROM profiles WHERE user_id = ?"
    ).bind(user.userId).first();
    const id = crypto.randomUUID();
    const authorName = String(profile?.display_name || "Usuário Uai").slice(0, 80);
    await env.DB.prepare(
      "INSERT INTO chat_messages (id, author_id, author_name, content, author_avatar_type, author_avatar_url) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, user.userId, authorName, content, profile?.avatar_type || "default", profile?.avatar_url || null).run();
    return json({
      message: { id, author_id: user.userId, author_name: authorName, content,
        author_avatar_type: profile?.avatar_type || "default", author_avatar_url: profile?.avatar_url || null }
    }, 201, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

async function privateConversationsRoute(request, env, user, conversationId = null) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);

  if (!conversationId && request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT c.id, c.participant_one, c.participant_two, c.initiated_by,
              c.status, c.created_at, c.updated_at,
              CASE WHEN c.participant_one = ? THEN p2.display_name ELSE p1.display_name END AS other_display_name,
              (SELECT m.content FROM private_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message,
              (SELECT m.created_at FROM private_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message_at
         FROM private_conversations c
         LEFT JOIN profiles p1 ON p1.user_id = c.participant_one
         LEFT JOIN profiles p2 ON p2.user_id = c.participant_two
        WHERE c.participant_one = ? OR c.participant_two = ?
        ORDER BY c.updated_at DESC, c.id DESC LIMIT 50`
    ).bind(user.userId, user.userId, user.userId).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }

  if (!conversationId && request.method === "POST") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 2048);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || Object.keys(body)[0] !== "recipient_id" ||
        typeof body.recipient_id !== "string" || !body.recipient_id.trim() ||
        body.recipient_id.length > 128 || body.recipient_id.includes("/")) {
      return json({ error: "invalid_conversation_payload" }, 400, request);
    }
    const recipientId = body.recipient_id.trim();
    if (recipientId === user.userId) return json({ error: "cannot_message_self" }, 400, request);
    const recipient = await env.DB.prepare("SELECT user_id FROM profiles WHERE user_id = ?")
      .bind(recipientId).first();
    if (!recipient) return json({ error: "recipient_not_found" }, 404, request);
    const blocked = await env.DB.prepare(
      "SELECT 1 AS blocked FROM private_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1"
    ).bind(user.userId, recipientId, recipientId, user.userId).first();
    if (blocked) return json({ error: "messaging_blocked" }, 403, request);
    const [one, two] = [user.userId, recipientId].sort();
    const existing = await env.DB.prepare(
      "SELECT id, status, initiated_by FROM private_conversations WHERE participant_one = ? AND participant_two = ?"
    ).bind(one, two).first();
    if (existing) return json({ conversation: existing, existing: true }, 200, request);
    const id = crypto.randomUUID();
    const inserted = await env.DB.prepare(
      "INSERT OR IGNORE INTO private_conversations (id, participant_one, participant_two, initiated_by) VALUES (?, ?, ?, ?)"
    ).bind(id, one, two, user.userId).run();
    if (!Number(inserted?.meta?.changes || 0)) {
      const raced = await env.DB.prepare(
        "SELECT id, participant_one, participant_two, initiated_by, status FROM private_conversations WHERE participant_one = ? AND participant_two = ?"
      ).bind(one, two).first();
      if (!raced) return json({ error: "conversation_creation_conflict" }, 409, request);
      return json({ conversation: raced, existing: true }, 200, request);
    }
    return json({ conversation: { id, participant_one: one, participant_two: two, initiated_by: user.userId, status: "pending" } }, 201, request);
  }

  if (!conversationId || conversationId.length > 128 || conversationId.includes("/")) {
    return json({ error: "invalid_conversation_id" }, 400, request);
  }
  const conversation = await env.DB.prepare(
    "SELECT id, participant_one, participant_two, initiated_by, status FROM private_conversations WHERE id = ? AND (participant_one = ? OR participant_two = ?) LIMIT 1"
  ).bind(conversationId, user.userId, user.userId).first();
  if (!conversation) return json({ error: "conversation_not_found" }, 404, request);

  if (request.method === "PATCH") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 1024);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || !["accepted", "declined"].includes(body.status)) {
      return json({ error: "invalid_conversation_status" }, 400, request);
    }
    if (conversation.initiated_by === user.userId) return json({ error: "only_recipient_can_respond" }, 403, request);
    if (conversation.status !== "pending") return json({ error: "conversation_already_resolved" }, 409, request);
    const otherParticipant = conversation.participant_one === user.userId ? conversation.participant_two : conversation.participant_one;
    const blocked = await env.DB.prepare(
      "SELECT 1 AS blocked FROM private_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1"
    ).bind(user.userId, otherParticipant, otherParticipant, user.userId).first();
    if (blocked) return json({ error: "messaging_blocked" }, 403, request);
    const updated = await env.DB.prepare(
      "UPDATE private_conversations SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ? AND status = 'pending'"
    ).bind(body.status, conversationId).run();
    if (!Number(updated?.meta?.changes || 0)) {
      return json({ error: "conversation_already_resolved" }, 409, request);
    }
    return json({ conversation_id: conversationId, status: body.status }, 200, request);
  }

  if (request.method === "GET" || request.method === "POST") {
    if (conversation.status !== "accepted") return json({ error: "conversation_not_accepted" }, 403, request);
    const blocked = await env.DB.prepare(
      "SELECT 1 AS blocked FROM private_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1"
    ).bind(user.userId, conversation.participant_one === user.userId ? conversation.participant_two : conversation.participant_one,
           conversation.participant_one === user.userId ? conversation.participant_two : conversation.participant_one, user.userId).first();
    if (blocked) return json({ error: "messaging_blocked" }, 403, request);
    if (request.method === "GET") {
      const rawLimit = new URL(request.url).searchParams.get("limit") || "40";
      if (!/^[0-9]{1,2}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 50) {
        return json({ error: "invalid_limit" }, 400, request);
      }
      const result = await env.DB.prepare(
        "SELECT id, conversation_id, sender_id, content, created_at FROM private_messages WHERE conversation_id = ? ORDER BY created_at DESC, id DESC LIMIT ?"
      ).bind(conversationId, Number(rawLimit)).all();
      return json({ items: Array.isArray(result?.results) ? result.results.reverse() : [] }, 200, request);
    }
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const body = await readJson(request, 4096);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || Object.keys(body)[0] !== "content" ||
        typeof body.content !== "string") return json({ error: "invalid_message_payload" }, 400, request);
    const content = body.content.trim();
    if (!content || content.length > 2000) return json({ error: "invalid_message_content" }, 400, request);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO private_messages (id, conversation_id, sender_id, content) VALUES (?, ?, ?, ?)"
    ).bind(id, conversationId, user.userId, content).run();
    await env.DB.prepare(
      "UPDATE private_conversations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?"
    ).bind(conversationId).run();
    return json({ message: { id, conversation_id: conversationId, sender_id: user.userId, content } }, 201, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

async function privateBlockRoute(request, env, user, blockedId) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!blockedId || blockedId.length > 128 || blockedId.includes("/") || blockedId === user.userId) {
    return json({ error: "invalid_blocked_user" }, 400, request);
  }
  if (request.method === "POST") {
    await env.DB.prepare("INSERT OR IGNORE INTO private_blocks (blocker_id, blocked_id) VALUES (?, ?)")
      .bind(user.userId, blockedId).run();
    return json({ blocked: true, user_id: blockedId }, 200, request);
  }
  if (request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM private_blocks WHERE blocker_id = ? AND blocked_id = ?")
      .bind(user.userId, blockedId).run();
    return json({ blocked: false, user_id: blockedId }, 200, request);
  }
  return json({ error: "method_not_allowed" }, 405, request);
}

async function requireAdmin(env, user) {
  if (!env.DB || !user?.userId) return false;
  const row = await env.DB.prepare(
    "SELECT 1 AS allowed FROM admin_users WHERE user_id = ? LIMIT 1"
  ).bind(user.userId).first();
  return Boolean(row?.allowed);
}

async function adminPostsRoute(request, env, user) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!(await requireAdmin(env, user))) return json({ error: "admin_forbidden" }, 403, request);

  if (request.method === "GET") {
    const status = new URL(request.url).searchParams.get("status") || "pending";
    if (!["pending", "published", "rejected"].includes(status)) {
      return json({ error: "invalid_status" }, 400, request);
    }
    const result = await env.DB.prepare(
      `SELECT p.id, p.author_id, p.content, p.status, p.created_at,
              p.moderated_at, p.moderated_by, p.moderation_note,
              pr.display_name, pr.avatar_url
         FROM posts p LEFT JOIN profiles pr ON pr.user_id = p.author_id
        WHERE p.status = ? ORDER BY p.created_at ASC, p.id ASC LIMIT 50`
    ).bind(status).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }

  if (request.method === "PATCH") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const segments = new URL(request.url).pathname.split("/").filter(Boolean);
    const postId = segments[3] || "";
    if (!postId || postId.length > 128 || postId.includes("/")) {
      return json({ error: "invalid_post_id" }, 400, request);
    }
    const body = await readJson(request, 2048);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !["published", "rejected"].includes(body.status) ||
        Object.keys(body).some((key) => !["status", "note"].includes(key)) ||
        (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500))) {
      return json({ error: "invalid_moderation_payload" }, 400, request);
    }
    const note = (body.note || "").trim();
    const result = await env.DB.prepare(
      `UPDATE posts
          SET status = ?, moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
              moderated_by = ?, moderation_note = ?
        WHERE id = ? AND status = 'pending'`
    ).bind(body.status, user.userId, note, postId).run();
    if (!Number(result?.meta?.changes || 0)) {
      return json({ error: "pending_post_not_found" }, 404, request);
    }
    return json({ post_id: postId, status: body.status }, 200, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

const ADMIN_QUEUES = {
  artists: {
    table: "artists",
    columns: "id, user_id, artist_name, style, city, instagram, youtube, bio, photo_url, status, created_at, moderated_at, moderated_by, moderation_note"
  },
  events: {
    table: "events",
    columns: "id, title, event_date, event_time, address, category, description, contact, poster_url, status, created_by, created_at, moderated_at, moderated_by, moderation_note"
  },
  songs: {
    table: "songs",
    columns: "id, user_id, title, artist_name, producer_name, description, storage_path, mime_type, file_size, status, rights_confirmed_at, moderated_at, moderated_by, moderation_note, created_at"
  }
};

async function adminQueueRoute(request, env, user, kind) {
  const queue = ADMIN_QUEUES[kind];
  if (!queue || !env.DB) return json({ error: "queue_unavailable" }, 404, request);
  if (!(await requireAdmin(env, user))) return json({ error: "admin_forbidden" }, 403, request);

  if (request.method === "GET") {
    const status = new URL(request.url).searchParams.get("status") || "pending";
    if (!["pending", "published", "rejected"].includes(status)) {
      return json({ error: "invalid_status" }, 400, request);
    }
    const result = await env.DB.prepare(
      `SELECT ${queue.columns} FROM ${queue.table} WHERE status = ? ORDER BY created_at ASC, id ASC LIMIT 50`
    ).bind(status).all();
    return json({ items: Array.isArray(result?.results) ? result.results : [] }, 200, request);
  }

  if (request.method === "PATCH") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "content_type_must_be_json" }, 415, request);
    }
    const segments = new URL(request.url).pathname.split("/").filter(Boolean);
    const itemId = segments[3] || "";
    if (!itemId || itemId.length > 128 || itemId.includes("/")) {
      return json({ error: "invalid_item_id" }, 400, request);
    }
    const body = await readJson(request, 2048);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !["published", "rejected"].includes(body.status) ||
        Object.keys(body).some((key) => !["status", "note"].includes(key)) ||
        (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500))) {
      return json({ error: "invalid_moderation_payload" }, 400, request);
    }
    const result = await env.DB.prepare(
      `UPDATE ${queue.table}
          SET status = ?, moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
              moderated_by = ?, moderation_note = ?
        WHERE id = ? AND status = 'pending'`
    ).bind(body.status, user.userId, (body.note || "").trim(), itemId).run();
    if (!Number(result?.meta?.changes || 0)) {
      return json({ error: "pending_item_not_found" }, 404, request);
    }
    return json({ item_id: itemId, type: kind, status: body.status }, 200, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

async function publicProfileRoute(request, env, userId) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);
  if (!userId || userId.length > 128 || userId.includes("/")) return json({ error: "invalid_profile_id" }, 400, request);

  const profile = await env.DB.prepare(
    "SELECT user_id, display_name, account_type, bio, city, avatar_type, avatar_url, cover_url, created_at FROM profiles WHERE user_id = ? AND is_public = 1"
  ).bind(userId).first();

  return profile ? json({ profile }, 200, request) : json({ error: "profile_not_found" }, 404, request);
}

async function profileRoutes(request, env, user) {
  if (!env.DB) return json({ error: "database_unavailable" }, 503, request);

  if (request.method === "GET") {
    await env.DB.prepare(
      "INSERT INTO profiles (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING"
    ).bind(user.userId).run();
    const profile = await env.DB.prepare(
      "SELECT user_id, display_name, account_type, bio, city, is_public, avatar_type, avatar_url, cover_url, created_at, updated_at FROM profiles WHERE user_id = ?"
    ).bind(user.userId).first();
    return profile ? json({ profile }, 200, request) : json({ error: "profile_unavailable" }, 503, request);
  }

  if (request.method === "PATCH") {
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return json({ error: "content_type_must_be_json" }, 415, request);
    const body = await readJson(request);
    if (!validProfileInput(body)) return json({ error: "invalid_profile_payload" }, 400, request);

    await env.DB.prepare(
      "INSERT INTO profiles (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING"
    ).bind(user.userId).run();

    const fields = [];
    const values = [];
    for (const key of ["display_name", "bio", "city", "is_public"]) {
      if (body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(key === "is_public" ? (body[key] ? 1 : 0) : body[key].trim?.() ?? body[key]);
      }
    }
    fields.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    values.push(user.userId);
    await env.DB.prepare(
      `UPDATE profiles SET ${fields.join(", ")} WHERE user_id = ?`
    ).bind(...values).run();

    const profile = await env.DB.prepare(
      "SELECT user_id, display_name, account_type, bio, city, is_public, avatar_type, avatar_url, cover_url, created_at, updated_at FROM profiles WHERE user_id = ?"
    ).bind(user.userId).first();
    return json({ profile }, 200, request);
  }

  return json({ error: "method_not_allowed" }, 405, request);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Em produção, falhar fechado se o limitador nativo não estiver ligado.
    if (env.APP_ENV === "production" && !env.API_RATE_LIMITER) {
      return json({ error: "rate_limiter_not_configured" }, 503, request);
    }
    if (env.API_RATE_LIMITER) {
      try {
        // Proteção de borda aproximada por IP/região; não grava contadores no D1.
        const clientKey = request.headers.get("cf-connecting-ip") || "unknown";
        const { success } = await env.API_RATE_LIMITER.limit({ key: clientKey });
        if (!success) {
          const limited = json({ error: "rate_limited", retry_after_seconds: 60 }, 429, request);
          limited.headers.set("retry-after", "60");
          return limited;
        }
      } catch {
        // Se a proteção falhar, não encaminhar a chamada ao banco.
        return json({ error: "rate_limiter_unavailable" }, 503, request);
      }
    }

    if (request.method === "OPTIONS") {
      const origin = request.headers.get("origin");
      if (!origin || !ALLOWED_ORIGINS.has(origin)) return json({ error: "origin_not_allowed" }, 403, request);
      return new Response(null, { status: 204, headers: responseHeaders(request) });
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      if (!env.DB) return json({ ok: false, service: "capital-do-trem-api", state: "not_configured" }, 503, request);
      try {
        await env.DB.prepare("SELECT 1 AS ready").first();
        const placeholders = REQUIRED_TABLES.map(() => "?").join(", ");
        const tableResult = await env.DB.prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`
        ).bind(...REQUIRED_TABLES).all();
        const foundTables = Array.isArray(tableResult?.results) ? tableResult.results.length : 0;
        const schemaReady = foundTables === REQUIRED_TABLES.length;
        const authenticationReady = typeof env.FIREBASE_PROJECT_ID === "string" &&
          /^[a-z0-9-]{3,80}$/.test(env.FIREBASE_PROJECT_ID);
        const coreReady = schemaReady && authenticationReady;
        return json({
          ok: coreReady,
          service: "capital-do-trem-api",
          state: !schemaReady ? "schema_not_ready" : !authenticationReady ? "auth_not_configured" : "ready",
          database: "reachable",
          schema: schemaReady ? "ready" : "incomplete",
          tables_found: foundTables,
          tables_expected: REQUIRED_TABLES.length,
          authentication: authenticationReady ? "configured" : "not_configured",
          rate_limiting: env.API_RATE_LIMITER ? "configured" : "not_configured",
          media: "not_configured"
        }, coreReady ? 200 : 503, request);
      } catch {
        return json({ ok: false, service: "capital-do-trem-api", state: "database_unavailable" }, 503, request);
      }
    }

    const adminQueueMatch = /^\/api\/admin\/(artists|events|songs)(?:\/[^/]+)?$/.exec(url.pathname);
    if (adminQueueMatch) {
      if (request.method !== "GET" && request.method !== "PATCH") {
        return json({ error: "method_not_allowed" }, 405, request);
      }
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try {
        return await adminQueueRoute(request, env, user, adminQueueMatch[1]);
      } catch {
        return json({ error: "admin_queue_unavailable" }, 503, request);
      }
    }

    const catalogMatch = /^\/api\/catalog\/(artists|events|songs)$/.exec(url.pathname);
    if (catalogMatch) {
      if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, request);
      try {
        return await publicCatalogRoute(request, env, catalogMatch[1]);
      } catch {
        return json({ error: "catalog_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/private/conversations" || /^\/api\/private\/conversations\/[^/]+(?:\/messages)?$/.test(url.pathname)) {
      if (!["GET", "POST", "PATCH"].includes(request.method)) return json({ error: "method_not_allowed" }, 405, request);
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      const parts = url.pathname.split("/").filter(Boolean);
      const conversationId = parts[3] || null;
      const isMessages = parts[4] === "messages";
      if (conversationId && !isMessages && request.method !== "PATCH") return json({ error: "method_not_allowed" }, 405, request);
      if (isMessages && !["GET", "POST"].includes(request.method)) return json({ error: "method_not_allowed" }, 405, request);
      if (!conversationId && request.method === "PATCH") return json({ error: "method_not_allowed" }, 405, request);
      try {
        return await privateConversationsRoute(request, env, user, conversationId);
      } catch {
        return json({ error: "private_messages_unavailable" }, 503, request);
      }
    }

    const privateBlockMatch = /^\/api\/private\/blocks\/([^/]+)$/.exec(url.pathname);
    if (privateBlockMatch) {
      if (request.method !== "POST" && request.method !== "DELETE") return json({ error: "method_not_allowed" }, 405, request);
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      let blockedId;
      try { blockedId = decodeURIComponent(privateBlockMatch[1]); } catch {
        return json({ error: "invalid_blocked_user" }, 400, request);
      }
      try { return await privateBlockRoute(request, env, user, blockedId); } catch {
        return json({ error: "private_block_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/chat/messages") {
      if (request.method !== "GET" && request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405, request);
      }
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try {
        return await groupChatRoute(request, env, user);
      } catch {
        return json({ error: "chat_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/admin/posts" || /^\/api\/admin\/posts\/[^/]+$/.test(url.pathname)) {
      if (request.method !== "GET" && request.method !== "PATCH") {
        return json({ error: "method_not_allowed" }, 405, request);
      }
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try {
        return await adminPostsRoute(request, env, user);
      } catch {
        return json({ error: "admin_posts_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/me/playlists" || /^\/api\/me\/playlists\/[^/]+(?:\/songs(?:\/[^/]+)?)?$/.test(url.pathname)) {
      if (!["GET", "POST", "DELETE"].includes(request.method)) return json({ error: "method_not_allowed" }, 405, request);
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      const parts = url.pathname.split("/").filter(Boolean);
      const playlistId = parts[3] || null;
      const songId = parts[5] || null;
      if (playlistId && !songId && request.method === "POST") return json({ error: "method_not_allowed" }, 405, request);
      if (playlistId && songId && !["POST", "DELETE"].includes(request.method)) return json({ error: "method_not_allowed" }, 405, request);
      try { return await playlistsRoute(request, env, user, playlistId, songId); } catch {
        return json({ error: "playlist_operation_failed" }, 503, request);
      }
    }

    if (url.pathname === "/api/me/posts") {
      if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, request);
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try { return await myPostsRoute(request, env, user); } catch {
        return json({ error: "my_posts_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/me/saved-posts" || url.pathname.startsWith("/api/me/saved-posts/")) {
      if (!["GET", "POST", "DELETE"].includes(request.method)) return json({ error: "method_not_allowed" }, 405, request);
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      const parts = url.pathname.split("/").filter(Boolean);
      let postId = parts.length === 4 ? (parts[3] || null) : null;
      if (parts.length > 4) return json({ error: "invalid_post_id" }, 400, request);
      if (postId) {
        try { postId = decodeURIComponent(postId); } catch {
          return json({ error: "invalid_post_id" }, 400, request);
        }
        if (request.method === "GET") return json({ error: "method_not_allowed" }, 405, request);
      } else if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, request);
      try { return await savedPostsRoute(request, env, user, postId); } catch {
        return json({ error: "saved_posts_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/stories") {
      if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, request);
      try {
        return await publicStoriesRoute(request, env);
      } catch {
        return json({ error: "stories_unavailable" }, 503, request);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/feed") {
      try {
        return await publicFeedRoute(request, env);
      } catch {
        return json({ error: "feed_unavailable" }, 503, request);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/posts") {
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try {
        return await createPostRoute(request, env, user);
      } catch {
        return json({ error: "post_creation_failed" }, 503, request);
      }
    }

    if (url.pathname.startsWith("/api/posts/")) {
      const segments = url.pathname.split("/").filter(Boolean);
      if (segments.length === 4 && segments[0] === "api" && segments[1] === "posts" && segments[3] === "like") {
        let postId;
        try { postId = decodeURIComponent(segments[2]); } catch {
          return json({ error: "invalid_post_id" }, 400, request);
        }
        const user = request.method === "GET"
          ? (getBearerToken(request) ? await authenticate(request, env) : null)
          : await authenticate(request, env);
        if (request.method !== "GET" && !user) return json({ error: "unauthorized" }, 401, request);
        try {
          return await postSocialRoute(request, env, postId, user);
        } catch {
          return json({ error: "post_social_unavailable" }, 503, request);
        }
      }
      if (segments.length === 4 && segments[0] === "api" && segments[1] === "posts" && segments[3] === "comments") {
        let postId;
        try { postId = decodeURIComponent(segments[2]); } catch {
          return json({ error: "invalid_post_id" }, 400, request);
        }
        const user = request.method === "POST" ? await authenticate(request, env) : null;
        if (request.method === "POST" && !user) return json({ error: "unauthorized" }, 401, request);
        try {
          return await postCommentsRoute(request, env, postId, user);
        } catch {
          return json({ error: "post_comments_unavailable" }, 503, request);
        }
      }
    }

    if (request.method === "GET" && url.pathname.startsWith("/api/profiles/")) {
      let publicUserId = "";
      try {
        publicUserId = decodeURIComponent(url.pathname.slice("/api/profiles/".length));
      } catch {
        return json({ error: "invalid_profile_id" }, 400, request);
      }
      try {
        return await publicProfileRoute(request, env, publicUserId);
      } catch {
        return json({ error: "profile_unavailable" }, 503, request);
      }
    }

    if (url.pathname === "/api/me/profile") {
      const user = await authenticate(request, env);
      if (!user) return json({ error: "unauthorized" }, 401, request);
      try {
        return await profileRoutes(request, env, user);
      } catch {
        return json({ error: "profile_operation_failed" }, 500, request);
      }
    }

    return json({ error: "not_found" }, 404, request);
  }
};
