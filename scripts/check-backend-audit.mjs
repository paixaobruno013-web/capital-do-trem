import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const script = resolve(fileURLToPath(new URL('./audit-backend-dependencies.mjs', import.meta.url)));
const fixture = await mkdtemp(join(tmpdir(), 'capital-do-trem-backend-audit-'));
try {
  await mkdir(join(fixture, 'src'), { recursive: true });
  await mkdir(join(fixture, 'node_modules', 'ignored'), { recursive: true });
  await writeFile(join(fixture, 'src', 'sample.js'), [
    'client.auth.signInWithPassword()',
    "client.from('profiles')",
    "client.rpc('secure_action')",
    'client.storage.from(bucket).createSignedUrl(path)',
    "client.channel('updates').subscribe()",
    "client.functions.invoke('delete-account')",
    'const endpoint = "https://example.supabase.co"'
  ].join('\n'));
  await writeFile(join(fixture, 'node_modules', 'ignored', 'ignored.js'), "client.from('ignored')");
  const run = spawnSync(process.execPath, [script], { cwd: fixture, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || 'Auditoria terminou com erro');
  for (const category of ['auth', 'database', 'rpc', 'storage', 'realtime', 'edge-functions', 'direct-supabase-url']) {
    assert.match(run.stdout, new RegExp('^' + category + ': [1-9][0-9]* linha', 'm'), 'Categoria não detectada: ' + category);
  }
  assert.match(run.stdout, /Arquivos analisados: 1/);
  assert.doesNotMatch(run.stdout, /signInWithPassword|secure_action|example\.supabase\.co/);
  console.log('Teste da auditoria de backend: aprovado');
} finally {
  await rm(fixture, { recursive: true, force: true });
}
