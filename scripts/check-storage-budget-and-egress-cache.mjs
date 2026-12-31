import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const migration = await readFile('supabase/migrations/20261204221355_capital_do_trem_storage_capacity_guard.sql', 'utf8');
const auth = await readFile('supabase/auth.js', 'utf8');
const feed = await readFile('home-feed.js', 'utf8');

assert.match(migration, /v_limit_bytes constant bigint := 838860800/, 'o teto de armazenamento deve ficar em 800 MiB');
assert.match(migration, /pg_advisory_xact_lock/, 'uploads simultâneos devem ser serializados para não ultrapassar o teto');
assert.match(migration, /storage\.objects/, 'o cálculo deve considerar os arquivos já armazenados');
assert.match(migration, /storage\.s3_multipart_uploads/, 'uploads multipart em andamento também devem contar');
assert.match(migration, /as restrictive[\s\S]*for insert[\s\S]*to authenticated/, 'a trava deve restringir todos os caminhos de upload autenticados');
assert.match(migration, /O limite seguro de armazenamento do CAPITAL DO TREM foi atingido/, 'o bloqueio deve retornar uma mensagem clara em português');

assert.match(auth, /export async function getCachedPublishedMediaUrls/, 'o cache de URLs assinadas públicas deve estar disponível');
assert.match(auth, /PUBLISHED_SIGNED_URL_CACHE_KEY/, 'o cache de links publicados deve persistir entre aberturas do app');
assert.match(auth, /expiresAt: now \+ Math\.max\(30, expiresIn - 120\) \* 1000/, 'links assinados devem expirar no cache antes do token');
assert.match(auth, /getCachedPublishedMediaUrls\('capital-do-trem-audio'/, 'o catálogo público de músicas deve reutilizar links válidos');

assert.match(feed, /getCachedPublishedMediaUrls/, 'o Feed deve reutilizar links assinados das mídias publicadas');
assert.match(feed, /const renderableMediaRows=\(mediaQ\.data\|\|\[\]\)\.filter\(row=>row\.media_type==='image'\|\|row\.media_type==='video'\)/, 'o Feed deve solicitar URLs assinadas apenas para imagens e vídeos exibidos');
assert.match(feed, /signedMedia\(renderableMediaRows\)/, 'o Feed não deve assinar URLs de tipos de mídia que não renderiza');
assert.match(feed, /video\.preload='none'/, 'vídeos do Feed não devem ser baixados automaticamente');

console.log('Trava de armazenamento, cache de mídias publicadas e proteção contra tráfego automático verificados.');
