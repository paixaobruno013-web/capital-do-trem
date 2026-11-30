const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/health") {
      if (!env.DB || !env.MEDIA) {
        return json({
          ok: false,
          service: "capital-do-trem-api",
          state: "not_configured",
          message: "D1 e R2 ainda precisam ser vinculados."
        }, 503);
      }

      try {
        await env.DB.prepare("SELECT 1 AS ready").first();
        return json({
          ok: true,
          service: "capital-do-trem-api",
          state: "ready",
          database: "reachable",
          media: "bound"
        });
      } catch {
        return json({
          ok: false,
          service: "capital-do-trem-api",
          state: "database_unavailable"
        }, 503);
      }
    }

    return json({ error: "not_found" }, 404);
  }
};
