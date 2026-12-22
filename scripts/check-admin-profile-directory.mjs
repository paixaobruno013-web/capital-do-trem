import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const auth = await readFile(new URL('../supabase/auth.js', import.meta.url), 'utf8');
const schema = await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261222220000_allow_admin_read_all_profiles.sql', import.meta.url), 'utf8');

const start = auth.indexOf('export async function getPublicProfiles()');
const end = auth.indexOf('\n}', start);
assert.ok(start >= 0 && end > start, 'getPublicProfiles deve existir');
const implementation = auth.slice(start, end + 2);
assert.match(implementation, /await isCurrentUserAdmin\(\)/);
assert.match(implementation, /if \(!isAdmin\) query = query\.eq\('is_public', true\)/);
assert.match(schema, /create policy "profiles_read_admin" on public\.profiles[\s\S]*?for select to authenticated[\s\S]*?private\.is_admin\(\)/);
assert.match(migration, /create policy "profiles_read_admin" on public\.profiles[\s\S]*?for select to authenticated[\s\S]*?private\.is_admin\(\)/);
console.log('Diretório de perfis: acesso administrativo separado da visibilidade pública.');
