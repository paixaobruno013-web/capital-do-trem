import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-gallery-cleanup-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
  const token = req.headers.get("x-gallery-cleanup-token") || "";
  if (!token || token.length < 40) return new Response("Unauthorized", { status: 401, headers: cors });
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return new Response("Server configuration unavailable", { status: 500, headers: cors });

  const verifier = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: allowed, error: verifyError } = await verifier.rpc("verify_private_gallery_cleanup_secret", { p_secret: token });
  if (verifyError || allowed !== true) return new Response("Unauthorized", { status: 401, headers: cors });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let deleted = 0;
  for (let batch = 0; batch < 10; batch++) {
    const { data: expired, error } = await admin.from("private_gallery_items")
      .select("id,storage_path").lte("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: true }).limit(500);
    if (error) return new Response(JSON.stringify({ error: error.message, deleted }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    if (!expired?.length) break;
    const { error: removeError } = await admin.storage.from("capital-do-trem-private-gallery").remove(expired.map((item) => item.storage_path));
    if (removeError) return new Response(JSON.stringify({ error: removeError.message, deleted }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    const { error: rowError } = await admin.from("private_gallery_items").delete().in("id", expired.map((item) => item.id));
    if (rowError) return new Response(JSON.stringify({ error: rowError.message, deleted }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    deleted += expired.length;
    if (expired.length < 500) break;
  }
  let expiredFeedPosts = 0;
  for (let batch = 0; batch < 10; batch++) {
    const { data: posts, error: postsError } = await admin.from("posts")
      .select("id").eq("post_type", "feed").lte("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: true }).limit(100);
    if (postsError) return new Response(JSON.stringify({ error: postsError.message, deleted, expiredFeedPosts }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    if (!posts?.length) break;
    const ids = posts.map((post) => post.id);
    const { data: media, error: mediaError } = await admin.from("post_media")
      .select("id,bucket_id,storage_path").in("post_id", ids);
    if (mediaError) return new Response(JSON.stringify({ error: mediaError.message, deleted, expiredFeedPosts }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    const byBucket = new Map<string, string[]>();
    for (const item of media || []) {
      const bucket = item.bucket_id || "capital-do-trem-social";
      const paths = byBucket.get(bucket) || [];
      paths.push(item.storage_path);
      byBucket.set(bucket, paths);
    }
    for (const [bucket, paths] of byBucket) {
      const { error: removeError } = await admin.storage.from(bucket).remove(paths);
      if (removeError) return new Response(JSON.stringify({ error: removeError.message, deleted, expiredFeedPosts }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    }
    const { error: deleteError } = await admin.from("posts").delete().in("id", ids);
    if (deleteError) return new Response(JSON.stringify({ error: deleteError.message, deleted, expiredFeedPosts }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
    expiredFeedPosts += ids.length;
    if (ids.length < 100) break;
  }

  let expiredStories = 0;
  for (const table of ["user_stories", "admin_stories"] as const) {
    for (let batch = 0; batch < 10; batch++) {
      const { data: stories, error: storiesError } = await admin.from(table)
        .select("id,media_path").lte("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: true }).limit(100);
      if (storiesError) return new Response(JSON.stringify({ error: storiesError.message, deleted, expiredFeedPosts, expiredStories }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
      if (!stories?.length) break;
      const paths = stories.map((story) => story.media_path).filter((path): path is string => Boolean(path));
      if (paths.length) {
        const { error: removeError } = await admin.storage.from("capital-do-trem-media").remove(paths);
        if (removeError) return new Response(JSON.stringify({ error: removeError.message, deleted, expiredFeedPosts, expiredStories }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
      }
      const { error: deleteError } = await admin.from(table).delete().in("id", stories.map((story) => story.id));
      if (deleteError) return new Response(JSON.stringify({ error: deleteError.message, deleted, expiredFeedPosts, expiredStories }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
      expiredStories += stories.length;
      if (stories.length < 100) break;
    }
  }

  return new Response(JSON.stringify({ ok: true, deleted, expiredFeedPosts, expiredStories, checked_at: new Date().toISOString() }), {
    status: 200, headers: { ...cors, "Content-Type": "application/json" }
  });
});
