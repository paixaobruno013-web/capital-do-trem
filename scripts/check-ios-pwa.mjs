import { readFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile('manifest.webmanifest', 'utf8'));
const html = await readFile('index.html', 'utf8');
const sw = await readFile('sw.js', 'utf8');
const info = await readFile('scripts/prepare-ios-info.py', 'utf8');
const auth = await readFile('supabase/auth.js', 'utf8');

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

assert(manifest.name === 'Capital do Trem', 'Nome do PWA incorreto.');
assert(manifest.display === 'standalone', 'PWA precisa abrir em modo standalone.');
assert(manifest.start_url && manifest.scope, 'Manifesto sem start_url/scope.');
assert(html.includes('apple-mobile-web-app-capable') && html.includes('apple-mobile-web-app-title'), 'Metadados Apple ausentes.');
assert(html.includes('rel="apple-touch-icon" sizes="180x180" href="./assets/apple-touch-icon.png" type="image/png"'), 'Safari precisa de ícone Apple touch PNG 180x180.');
assert(sw.includes("event.request.headers.has('Authorization')"), 'Service worker precisa ignorar requisições autenticadas.');
assert(/url\.search\)\s*return;/.test(sw), 'Service worker precisa ignorar URLs com query string.');
assert(sw.includes('private|no-store|no-cache'), 'Service worker precisa respeitar Cache-Control privado.');
assert(sw.includes("response.headers.has('Set-Cookie')"), 'Service worker precisa evitar cache de respostas com cookie.');
assert(info.includes('NSCameraUsageDescription') && info.includes('NSMicrophoneUsageDescription'), 'Descrições de câmera/microfone ausentes.');
assert(info.includes('background_modes.append("audio")') && info.includes('info["UIBackgroundModes"]'), 'Modo de áudio em segundo plano ausente na preparação nativa do iOS.');
assert(info.includes('somente quando você toca'), 'Permissão de localização precisa explicar ação explícita do usuário.');
assert(!/from\\s*['\"]@capacitor\\//.test(auth), 'Safari/PWA não pode resolver imports npm estáticos do Capacitor.');
assert(auth.includes("import('@capacitor/app')") && auth.includes("import('@capacitor/browser')"), 'Plugins nativos devem ser carregados dinamicamente somente nos fluxos Android.');
assert(auth.includes("const isAndroidNative = () => getCapacitorPlatform() === 'android'"), 'A detecção nativa precisa ter fallback web para Safari/PWA.');

console.log('iOS/PWA: manifesto, metadados Apple, consentimento e proteções básicas de cache verificados.');
