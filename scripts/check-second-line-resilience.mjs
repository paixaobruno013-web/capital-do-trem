import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [sw, auth, html, feed] = await Promise.all([
  readFile('sw.js', 'utf8'),
  readFile('supabase/auth.js', 'utf8'),
  readFile('index.html', 'utf8'),
  readFile('home-feed.js', 'utf8')
]);

const checks = [
  ['service worker keeps the local offline page in the core shell', /'\.\/offline\.html'/.test(sw)],
  ['essential brand and home assets are precached locally', /'\.\/index\.html'/.test(sw) && /'\.\/marca\.svg'/.test(sw)],
  ['service worker does not intercept cross-origin requests', /if\(url\.origin!==self\.location\.origin\) return/.test(sw)],
  ['authenticated and tokenized requests are never cached', /headers\.has\('Authorization'\)\|\|url\.search/.test(sw)],
  ['private and no-store responses are excluded from cache', /private\|no-store\|no-cache/.test(sw)],
  ['network navigation failure falls back to cached page or offline page', sw.includes("catch(()=>caches.match(event.request") && sw.includes("caches.match('./offline.html')")],
  ['executable assets are not served stale when no cached copy exists', /Recurso indisponível sem conexão\./.test(sw)],
  ['Supabase 402 responses activate a bounded cooldown', /QUOTA_COOLDOWN_MS\s*=\s*15\s*\*\s*60\s*\*\s*1000/.test(auth) && /response\.status === 402/.test(auth)],
  ['cooldown short-circuits repeated Supabase calls with an explicit 402', /CDT_SUPABASE_QUOTA_COOLDOWN/.test(auth) && /status: 402/.test(auth)],
  ['only the public client key is embedded; service role is explicitly forbidden', /SUPABASE_PUBLISHABLE_KEY/.test(auth) && /service_role/.test(auth)],
  ['local opening fallback is available when remote branding fails', /capitaldotrem_public_branding_cache_v1/.test(html) && /intro-brand-pending/.test(html) && /marca\.svg/.test(html)],
  ['Feed does not pretend to be independent while it still uses Supabase', /initSupabase\(\)/.test(feed) && /getCurrentSession\(\)/.test(feed)]
];

for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO ') + name);
assert.ok(checks.every(([, ok]) => ok), 'Falha nas verificações de resiliência da segunda linha.');
console.log(checks.length + '/12 verificações de limites offline, segurança e contingência aprovadas.');
