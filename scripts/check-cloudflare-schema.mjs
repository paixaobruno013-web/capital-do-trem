import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [migration, migration2, worker, config, plan] = await Promise.all([
  readFile('cloudflare/migrations/0001_core.sql','utf8'),
  readFile('cloudflare/migrations/0002_complete_schema_gaps.sql','utf8'),
  readFile('cloudflare/src/index.js','utf8'),
  readFile('cloudflare/wrangler.toml','utf8'),
  readFile('cloudflare/MIGRATION-PLAN.md','utf8')
]);
const required = ['profiles','admin_users','artists','events','posts','site_settings','songs','song_likes','song_comments','chat_messages','private_conversations','private_messages','private_blocks','admin_stories','user_stories','playlists','playlist_songs','post_likes','post_comments','saved_posts','post_mentions','chat_group_members','app_installations','user_presence','calls','call_participants','call_invites','private_gallery_items','supporter_media','discussion_topics','discussion_topic_members','discussion_topic_messages'];
const combinedMigration = migration + '\\n' + migration2;
for (const table of required) assert.match(combinedMigration,new RegExp('CREATE TABLE IF NOT EXISTS '+table+'\\b','i'),'Tabela ausente: '+table);
assert.match(config,/binding = "DB"/);
assert.doesNotMatch(config,/binding = "MEDIA"/);
assert.match(worker,/\/api\/health/);
assert.match(worker,/jwtVerify\(token, FIREBASE_KEYS/,'Worker deve verificar tokens Firebase com jose');
assert.match(worker,/algorithms: \["RS256"\]/,'Somente RS256 deve ser aceito');
assert.match(worker,/issuer: FIREBASE_ISSUER\(projectId\)/,'Issuer Firebase deve ser validado');
assert.match(worker,/audience: projectId/,'Audience Firebase deve ser validada');
assert.match(worker,/url\.pathname === "\/api\/me\/profile"/,'API protegida de perfil ausente');
assert.match(worker,/url\.pathname === "\/api\/posts"/,'API de criação de publicações ausente');
assert.match(worker,/INSERT INTO posts \(id, author_id, content, status\) VALUES \(\?, \?, \?, 'pending'\)/,'Publicações devem entrar em moderação');
assert.match(worker,/url\.pathname === "\/api\/feed"/,'API pública do Feed ausente');
assert.match(worker,/url\.pathname\.startsWith\("\/api\/profiles\/"\)/,'API pública de perfis ausente');
assert.match(worker,/WHERE user_id = \? AND is_public = 1/,'Perfis privados não podem ser expostos');
assert.match(worker,/pr\.is_public = 1/,'Feed deve respeitar perfis públicos');
assert.match(worker,/p\.status = 'published'/,'Feed deve retornar somente publicações aprovadas');
assert.match(plan,/não (?:foi aplicada a um banco|foram aplicadas ao banco)/i);
assert.doesNotMatch(migration,/service_role|SUPABASE_SERVICE_ROLE/i);
console.log(required.length+'/32 tabelas previstas nas migrations D1; bindings, health check e limites documentados.');
