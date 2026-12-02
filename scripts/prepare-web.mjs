import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const root = process.cwd();
const webDir = join(root, 'www');
const files = [
  'index.html',
  'estudio.html',
  'offline.html',
  'conta.html',
  'rede.html',
  'rede.js',
  'capital-music-player.js',
  'persistent-music-player.js',
  'home-feed.js',
  'post-music.js',
  'music-upload.js',
  'music-playlists.js',
  'chat-topics.js',
  'chat-modern.css',
  'capital-futurista.css',
  'capital-modern-ui.css',
  'admin.html',
  'file-picker-guard.js',
  'admin-media.js',
  'admin-apoiadores.html',
  'apoiadores.html',
  'supporters-admin.js',
  'supporters-public.js',
  'privacidade.html',
  'account-deletion.html',
  'bate-papo.html',
  'chat-enhancements.js',
  'emoji-picker.js',
  'stories-ui.js',
  'home-story-composer.js',
  'event-social-composer.js',
  'capital-ai.js',
  'mobile-bottom-nav.js',
  'account-stories.js',
  'admin-stories.js',
  'avatar.html',
  'mensagens.html',
  'diagnostico.html',
  'marca.svg',
  'manifest.webmanifest',
  'sw.js',
  'update.js',
  'live-update.js',
  'cloudflare-client.mjs',
  'supabase/auth.js'
];

await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });

for (const file of files) {
  const destination = join(webDir, file);
  await mkdir(dirname(destination), { recursive: true });
  await cp(join(root, file), destination);
}

const assetsSource = join(root, 'assets');
const assetsDestination = join(webDir, 'assets');
await cp(assetsSource, assetsDestination, { recursive: true });
const logoBase64 = await readFile(join(assetsDestination, 'capital-do-trem-logo.jpg.b64'), 'utf8');
await writeFile(join(assetsDestination, 'capital-do-trem-logo.jpg'), Buffer.from(logoBase64.trim(), 'base64'));
await rm(join(assetsDestination, 'capital-do-trem-logo.jpg.b64'), { force: true });

console.log(`Arquivos web preparados em ${webDir} (${files.length} arquivos + pasta assets).`);
