/**
 * Cliente isolado da segunda linha Cloudflare.
 * Não inicializa nem substitui o Supabase. Só faz chamadas quando criado
 * explicitamente com uma URL HTTPS e um provedor de token Firebase.
 */
export class CloudflareApiError extends Error {
  constructor(message, { status = 0, code = "network_error", details = null } = {}) {
    super(message);
    this.name = "CloudflareApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = status === 0 || status === 429 || status >= 500;
  }
}

function normalizeBaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("Informe a URL da API Cloudflare.");
  }
  let url;
  try { url = new URL(value.trim()); } catch {
    throw new TypeError("A URL da API Cloudflare é inválida.");
  }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new TypeError("A API Cloudflare precisa usar HTTPS.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError("A URL base da API não pode conter credenciais, consulta ou fragmento.");
  }
  return url.toString().replace(/\/$/, "");
}

function validId(value, label) {
  const id = String(value ?? "");
  if (!id || id.length > 128 || id.includes("/")) {
    throw new TypeError(label + " inválido.");
  }
  return encodeURIComponent(id);
}

export function createCloudflareClient({ baseUrl, getIdToken = null, fetchImpl = globalThis.fetch } = {}) {
  const base = normalizeBaseUrl(baseUrl);
  if (typeof fetchImpl !== "function") throw new TypeError("A função fetch não está disponível.");

  async function request(path, { method = "GET", body, auth = false, optionalAuth = false } = {}) {
    const headers = new Headers({ Accept: "application/json" });
    if (body !== undefined) headers.set("Content-Type", "application/json");

    if (auth || optionalAuth) {
      let token = null;
      if (typeof getIdToken === "function") {
        try { token = await getIdToken(); } catch (error) {
          if (auth) throw new CloudflareApiError("Não foi possível obter a sessão de autenticação.", { code: "auth_token_unavailable", details: error?.message });
        }
      }
      if (auth && (typeof token !== "string" || !token.trim())) {
        throw new CloudflareApiError("Entre na sua conta para continuar.", { status: 401, code: "unauthorized" });
      }
      if (token) headers.set("Authorization", "Bearer " + token);
    }

    let response;
    try {
      response = await fetchImpl(base + path, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        cache: "no-store"
      });
    } catch (error) {
      throw new CloudflareApiError("Não foi possível alcançar a segunda linha.", { code: "network_error", details: error?.message });
    }

    let payload = null;
    try { payload = await response.json(); } catch {}
    if (!response.ok) {
      const code = typeof payload?.error === "string" ? payload.error : "api_error";
      throw new CloudflareApiError(code, { status: response.status, code, details: payload });
    }
    if (payload === null) throw new CloudflareApiError("A API retornou uma resposta inválida.", { status: response.status, code: "invalid_response" });
    return payload;
  }

  return Object.freeze({
    health: () => request("/api/health"),
    getFeed: ({ limit = 20, cursor = null } = {}) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (cursor) {
        params.set("before", String(cursor.before ?? ""));
        params.set("before_id", String(cursor.before_id ?? ""));
      }
      return request("/api/feed?" + params.toString());
    },
    getPublicProfile: (userId) => request("/api/profiles/" + validId(userId, "Perfil")),
    getMyPlaylists: () => request("/api/me/playlists", { auth: true }),
    createPlaylist: (name) => request("/api/me/playlists", { method: "POST", body: { name }, auth: true }),
    getPlaylistSongs: (playlistId) => request("/api/me/playlists/" + validId(playlistId, "Playlist"), { auth: true }),
    deletePlaylist: (playlistId) => request("/api/me/playlists/" + validId(playlistId, "Playlist"), { method: "DELETE", auth: true }),
    addSongToPlaylist: (playlistId, songId) => request("/api/me/playlists/" + validId(playlistId, "Playlist") + "/songs/" + validId(songId, "Música"), { method: "POST", auth: true }),
    removeSongFromPlaylist: (playlistId, songId) => request("/api/me/playlists/" + validId(playlistId, "Playlist") + "/songs/" + validId(songId, "Música"), { method: "DELETE", auth: true }),
    getMyPosts: ({ limit = 30 } = {}) => request("/api/me/posts?limit=" + encodeURIComponent(String(limit)), { auth: true }),
    getMySavedPosts: ({ limit = 30 } = {}) => request("/api/me/saved-posts?limit=" + encodeURIComponent(String(limit)), { auth: true }),
    savePost: (postId) => request("/api/me/saved-posts/" + validId(postId, "Publicação"), { method: "POST", auth: true }),
    unsavePost: (postId) => request("/api/me/saved-posts/" + validId(postId, "Publicação"), { method: "DELETE", auth: true }),
    getStories: ({ limit = 30 } = {}) => request("/api/stories?limit=" + encodeURIComponent(String(limit))),
    getCatalog: (kind, { limit = 20 } = {}) => {
      if (!["artists", "events", "songs"].includes(kind)) throw new TypeError("Catálogo inválido.");
      return request("/api/catalog/" + kind + "?limit=" + encodeURIComponent(String(limit)));
    },
    getGroupChatMessages: ({ limit = 40 } = {}) => request("/api/chat/messages?limit=" + encodeURIComponent(String(limit)), { auth: true }),
    sendGroupChatMessage: (content) => request("/api/chat/messages", { method: "POST", body: { content }, auth: true }),
    getPrivateConversations: () => request("/api/private/conversations", { auth: true }),
    startPrivateConversation: (recipientId) => request("/api/private/conversations", { method: "POST", body: { recipient_id: String(recipientId ?? "") }, auth: true }),
    respondPrivateConversation: (conversationId, status) => {
      if (!["accepted", "declined"].includes(status)) throw new TypeError("Resposta da conversa inválida.");
      return request("/api/private/conversations/" + validId(conversationId, "Conversa"), { method: "PATCH", body: { status }, auth: true });
    },
    getPrivateMessages: (conversationId, { limit = 40 } = {}) => request("/api/private/conversations/" + validId(conversationId, "Conversa") + "/messages?limit=" + encodeURIComponent(String(limit)), { auth: true }),
    sendPrivateMessage: (conversationId, content) => request("/api/private/conversations/" + validId(conversationId, "Conversa") + "/messages", { method: "POST", body: { content }, auth: true }),
    blockPrivateUser: (userId) => request("/api/private/blocks/" + validId(userId, "Usuário"), { method: "POST", auth: true }),
    unblockPrivateUser: (userId) => request("/api/private/blocks/" + validId(userId, "Usuário"), { method: "DELETE", auth: true }),
    getMyProfile: () => request("/api/me/profile", { auth: true }),
    updateMyProfile: (profile) => request("/api/me/profile", { method: "PATCH", body: profile, auth: true }),
    createPost: (content) => request("/api/posts", { method: "POST", body: { content }, auth: true }),
    getPostSocial: (postId) => request("/api/posts/" + validId(postId, "Publicação") + "/like", { optionalAuth: true }),
    likePost: (postId) => request("/api/posts/" + validId(postId, "Publicação") + "/like", { method: "POST", auth: true }),
    unlikePost: (postId) => request("/api/posts/" + validId(postId, "Publicação") + "/like", { method: "DELETE", auth: true }),
    getPostComments: (postId, { limit = 30 } = {}) => request("/api/posts/" + validId(postId, "Publicação") + "/comments?limit=" + encodeURIComponent(String(limit))),
    addPostComment: (postId, content) => request("/api/posts/" + validId(postId, "Publicação") + "/comments", { method: "POST", body: { content }, auth: true }),
    getAdminPosts: ({ status = "pending" } = {}) => request("/api/admin/posts?status=" + encodeURIComponent(status), { auth: true }),
    moderatePost: (postId, status, note = "") => request("/api/admin/posts/" + validId(postId, "Publicação"), { method: "PATCH", body: { status, note }, auth: true }),
    getAdminQueue: (kind, { status = "pending" } = {}) => {
      if (!["artists", "events", "songs"].includes(kind)) throw new TypeError("Fila administrativa inválida.");
      return request("/api/admin/" + kind + "?status=" + encodeURIComponent(status), { auth: true });
    },
    moderateAdminItem: (kind, itemId, status, note = "") => {
      if (!["artists", "events", "songs"].includes(kind)) throw new TypeError("Fila administrativa inválida.");
      return request("/api/admin/" + kind + "/" + validId(itemId, "Item"), { method: "PATCH", body: { status, note }, auth: true });
    }
  });
}
