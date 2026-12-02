import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = process.cwd();
const ignored = new Set(['.git', 'node_modules', 'www', 'android', 'ios', 'dist', 'build', 'coverage']);
const extensions = new Set(['.js', '.mjs', '.cjs', '.ts', '.html']);
const rules = [
  ['auth', /\.auth\.|signInWithPassword|signUp\(|signOut\(|resetPasswordForEmail|onAuthStateChange/g],
  ['database', /\.from\s*\(/g],
  ['rpc', /\.rpc\s*\(/g],
  ['storage', /\.storage\s*\.|createSignedUrl|createSignedUrls|getPublicUrl/g],
  ['realtime', /\.channel\s*\(|\.on\s*\(\s*['"]postgres_changes|\.subscribe\s*\(/g],
  ['edge-functions', /\.functions\s*\.\s*invoke|\/functions\/v1\//g],
  ['direct-supabase-url', /https:\/\/[a-z0-9-]+\.supabase\.co/g]
];

const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && ignored.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (extensions.has(entry.name.slice(entry.name.lastIndexOf('.')))) files.push(path);
  }
}
await walk(root);

const totals = new Map(rules.map(([name]) => [name, 0]));
const locations = new Map(rules.map(([name]) => [name, new Set()]));
for (const file of files) {
  const source = await readFile(file, 'utf8');
  const lines = source.split(/\r?\n/);
  for (const [name, pattern] of rules) {
    for (let i = 0; i < lines.length; i++) {
      pattern.lastIndex = 0;
      if (pattern.test(lines[i])) {
        totals.set(name, totals.get(name) + 1);
        locations.get(name).add(relative(root, file));
      }
    }
  }
}

console.log('Capital do Trem — inventário estático de dependências do backend');
console.log('Arquivos analisados: ' + files.length);
for (const [name] of rules) {
  const paths = [...locations.get(name)].sort();
  console.log(name + ': ' + totals.get(name) + ' linha(s) em ' + paths.length + ' arquivo(s)');
  for (const path of paths) console.log('  - ' + path);
}
console.log('Este relatório é um mapa de revisão, não prova equivalência funcional nem autoriza migração.');
