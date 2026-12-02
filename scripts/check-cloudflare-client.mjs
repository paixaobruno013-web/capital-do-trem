import assert from "node:assert/strict";
import { createCloudflareClient, CloudflareApiError } from "../cloudflare-client.mjs";

const calls = [];
const client = createCloudflareClient({
  baseUrl: "https://capital-do-trem-api.example.workers.dev/",
  getIdToken: async () => "firebase-test-token",
  fetchImpl: async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ ok: true, items: [] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  }
});

await client.health();
assert.equal(calls[0].url, "https://capital-do-trem-api.example.workers.dev/api/health");
await client.getFeed({ limit: 10, cursor: { before: "2026-12-01T10:00:00Z", before_id: "post-1" } });
assert.match(calls[1].url, /limit=10/);
assert.match(calls[1].url, /before_id=post-1/);
await client.getPublicProfile("user 1");
assert.match(calls[2].url, /user%201$/);
await client.getGroupChatMessages({ limit: 25 });
assert.match(calls[3].url, /api\/chat\/messages\?limit=25$/);
assert.equal(calls[3].options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.sendGroupChatMessage("Salve, grupo!");
assert.equal(calls[4].options.method, "POST");
assert.deepEqual(JSON.parse(calls[4].options.body), { content: "Salve, grupo!" });
await client.getMyProfile();
assert.equal(calls[5].options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.updateMyProfile({ display_name: "Maquinista" });
assert.equal(calls[6].options.method, "PATCH");
await client.createPost("Publicação de teste");
assert.equal(calls[7].options.method, "POST");
assert.deepEqual(JSON.parse(calls[7].options.body), { content: "Publicação de teste" });
await client.getPostSocial("post-1");
assert.equal(calls[8].options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.likePost("post-1");
assert.equal(calls[9].options.method, "POST");
await client.unlikePost("post-1");
assert.equal(calls[10].options.method, "DELETE");
await client.getPostComments("post-1", { limit: 12 });
assert.match(calls[11].url, /comments\?limit=12$/);
await client.addPostComment("post-1", "Comentário");
assert.equal(calls[12].options.headers.get("Authorization"), "Bearer firebase-test-token");

await client.getAdminPosts();
assert.match(calls[13].url, /api\/admin\/posts\?status=pending$/);
assert.equal(calls[13].options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.moderatePost("post-2", "published", "Revisado");
assert.equal(calls[14].options.method, "PATCH");
assert.equal(calls[14].options.headers.get("Authorization"), "Bearer firebase-test-token");
assert.deepEqual(JSON.parse(calls[14].options.body), { status: "published", note: "Revisado" });

await client.getAdminQueue("songs");
assert.match(calls[15].url, /api\/admin\/songs\?status=pending$/);
assert.equal(calls[15].options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.moderateAdminItem("events", "event-9", "rejected", "Dados incompletos");
assert.equal(calls[16].options.method, "PATCH");
assert.match(calls[16].url, /api\/admin\/events\/event-9$/);
assert.deepEqual(JSON.parse(calls[16].options.body), { status: "rejected", note: "Dados incompletos" });
assert.throws(() => client.getAdminQueue("users"), /inválida/);
await client.getCatalog("artists", { limit: 12 });
assert.match(calls[17].url, /api\/catalog\/artists\?limit=12$/);
assert.equal(calls[17].options.headers.get("Authorization"), null);
await client.getCatalog("events");
assert.match(calls[18].url, /api\/catalog\/events\?limit=20$/);
await client.getCatalog("songs");
assert.match(calls[19].url, /api\/catalog\/songs\?limit=20$/);
assert.throws(() => client.getCatalog("private"), /inválido/);
await client.getPrivateConversations();
assert.match(calls.at(-1).url, /api\/private\/conversations$/);
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.startPrivateConversation("user-2");
assert.equal(calls.at(-1).options.method, "POST");
assert.deepEqual(JSON.parse(calls.at(-1).options.body), { recipient_id: "user-2" });
await client.respondPrivateConversation("conv-1", "accepted");
assert.equal(calls.at(-1).options.method, "PATCH");
assert.deepEqual(JSON.parse(calls.at(-1).options.body), { status: "accepted" });
await client.getPrivateMessages("conv-1", { limit: 25 });
assert.match(calls.at(-1).url, /conv-1\/messages\?limit=25$/);
await client.sendPrivateMessage("conv-1", "Oi, tudo bem?");
assert.equal(calls.at(-1).options.method, "POST");
assert.deepEqual(JSON.parse(calls.at(-1).options.body), { content: "Oi, tudo bem?" });
await client.blockPrivateUser("user-2");
assert.equal(calls.at(-1).options.method, "POST");
assert.match(calls.at(-1).url, /api\/private\/blocks\/user-2$/);
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.unblockPrivateUser("user-2");
assert.equal(calls.at(-1).options.method, "DELETE");
assert.match(calls.at(-1).url, /api\/private\/blocks\/user-2$/);
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
assert.throws(() => client.respondPrivateConversation("conv-1", "pending"), /inválida/);
assert.throws(() => client.getPrivateMessages("../admin"), /inválido/);
await client.getMyPosts({ limit: 12 });
assert.ok(calls.at(-1).url.includes("/api/me/posts?limit=12"));
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.getMySavedPosts({ limit: 15 });
assert.ok(calls.at(-1).url.includes("/api/me/saved-posts?limit=15"));
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.savePost("post-7");
assert.equal(calls.at(-1).options.method, "POST");
assert.ok(calls.at(-1).url.endsWith("/api/me/saved-posts/post-7"));
await client.unsavePost("post-7");
assert.equal(calls.at(-1).options.method, "DELETE");
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
assert.throws(() => client.savePost("../admin"), /inválido/);

await client.getStories({ limit: 12 });
assert.match(calls.at(-1).url, /api\/stories\?limit=12$/);
assert.equal(calls.at(-1).options.headers.get("Authorization"), null);
await client.getStories();
assert.match(calls.at(-1).url, /api\/stories\?limit=30$/);
await client.getMyPlaylists();
assert.match(calls.at(-1).url, /api\/me\/playlists$/);
assert.equal(calls.at(-1).options.headers.get("Authorization"), "Bearer firebase-test-token");
await client.createPlaylist("Favoritas");
assert.equal(calls.at(-1).options.method, "POST");
assert.deepEqual(JSON.parse(calls.at(-1).options.body), { name: "Favoritas" });
await client.getPlaylistSongs("playlist-1");
assert.match(calls.at(-1).url, /api\/me\/playlists\/playlist-1$/);
await client.addSongToPlaylist("playlist-1", "song-1");
assert.equal(calls.at(-1).options.method, "POST");
assert.match(calls.at(-1).url, /playlist-1\/songs\/song-1$/);
await client.removeSongFromPlaylist("playlist-1", "song-1");
assert.equal(calls.at(-1).options.method, "DELETE");
await client.deletePlaylist("playlist-1");
assert.equal(calls.at(-1).options.method, "DELETE");
assert.throws(() => client.addSongToPlaylist("../admin", "song-1"), /inválido/);


assert.throws(() => createCloudflareClient({ baseUrl: "http://api.example.com" }), /HTTPS/);
assert.throws(() => createCloudflareClient({ baseUrl: "https://user:pass@example.com" }), /credenciais/);
assert.throws(() => client.getPublicProfile("../admin"), /inválido/);

const noSession = createCloudflareClient({
  baseUrl: "https://api.example.workers.dev",
  fetchImpl: async () => { throw new Error("não deveria chamar a rede"); }
});
await assert.rejects(() => noSession.getMyProfile(), (error) =>
  error instanceof CloudflareApiError && error.status === 401 && error.code === "unauthorized");

const failed = createCloudflareClient({
  baseUrl: "https://api.example.workers.dev",
  fetchImpl: async () => new Response(JSON.stringify({ error: "database_unavailable" }), { status: 503 })
});
await assert.rejects(() => failed.health(), (error) =>
  error instanceof CloudflareApiError && error.status === 503 && error.retryable && error.code === "database_unavailable");

console.log("Cliente isolado Cloudflare: HTTPS, Feed/perfil/interações, chat textual, playlists pessoais, Stories públicos, catálogos públicos, filas administrativas, token Firebase, validação de IDs e erros HTTP verificados.");
