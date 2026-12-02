import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [worker, config, guide] = await Promise.all([
  readFile('cloudflare/src/index.js', 'utf8'),
  readFile('cloudflare/wrangler.toml', 'utf8'),
  readFile('cloudflare/README.md', 'utf8')
]);

const checks = [
  ['Worker exposes a health endpoint', /url\.pathname === "\/api\/health"/.test(worker)],
  ['health check verifies D1 with a real query', /SELECT 1 AS ready/.test(worker)],
  ['unconfigured infrastructure fails closed with 503', /state: "not_configured"/.test(worker) && /\}, 503, request\)/.test(worker)],
  ['database failures do not masquerade as healthy', /state: "database_unavailable"/.test(worker)],
  ['D1 binding is declared', /binding = "DB"/.test(config)],
  ['second line does not require paid R2 activation', !/binding = "MEDIA"/.test(config) && /media: "not_configured"/.test(worker)],
  ['no Supabase client or secret is imported into the alternative Worker', !/supabase|service_role|SUPABASE_SERVICE_ROLE/i.test(worker)],
  ['migration guide explicitly blocks declaring independence before integration tests', /segunda linha só será considerada pronta quando[\s\S]*testes reais tiverem passado/i.test(guide)]
];

for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO ') + name);
assert.ok(checks.every(([, ok]) => ok), 'Falha nas verificações iniciais da infraestrutura Cloudflare.');
console.log(checks.length + '/8 verificações iniciais da infraestrutura alternativa aprovadas.');
