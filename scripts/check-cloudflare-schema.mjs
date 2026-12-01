import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [migration, worker, config, plan] = await Promise.all([
  readFile('cloudflare/migrations/0001_core.sql','utf8'),
  readFile('cloudflare/src/index.js','utf8'),
  readFile('cloudflare/wrangler.toml','utf8'),
  readFile('cloudflare/MIGRATION-PLAN.md','utf8')
]);
const required = ['profiles','admin_users','posts','songs','song_likes','song_comments','chat_messages','private_conversations','private_messages','private_blocks','admin_stories','user_stories','playlists','playlist_songs','post_likes','post_comments','saved_posts','post_mentions','chat_group_members'];
for (const table of required) assert.match(migration,new RegExp('CREATE TABLE IF NOT EXISTS '+table+'\\b','i'),'Tabela ausente: '+table);
assert.match(config,/binding = "DB"/);
assert.doesNotMatch(config,/binding = "MEDIA"/);
assert.match(worker,/\/api\/health/);
assert.match(plan,/não foi aplicada a um banco/i);
assert.doesNotMatch(migration,/service_role|SUPABASE_SERVICE_ROLE/i);
console.log(required.length+'/19 tabelas centrais preparadas; bindings, health check e limites documentados.');
