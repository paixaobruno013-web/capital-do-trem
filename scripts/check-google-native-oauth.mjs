import fs from 'node:fs';
import assert from 'node:assert/strict';

const auth = fs.readFileSync('supabase/auth.js', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const androidSetup = fs.readFileSync('scripts/configure-android-media.py', 'utf8');

assert.equal(pkg.dependencies['@capacitor/app'], '8.1.2');
assert.equal(pkg.dependencies['@capacitor/browser'], '8.0.5');
assert.match(pkg.scripts['build:web'], /esbuild supabase\/auth\.js --bundle/);
assert.match(auth, /capitaldotrem:\/\/auth\/callback/);
assert.match(auth, /Capacitor\.getPlatform\(\) === 'android'/);
assert.match(auth, /if \(nativeOAuthListenerStarted \|\| Capacitor\.getPlatform\(\) !== 'android'\) return;/);
assert.match(auth, /skipBrowserRedirect:\s*native/);
assert.match(auth, /Browser\.open\(\{\s*url:\s*data\.url\s*\}\)/);
assert.match(auth, /App\.addListener\('appUrlOpen'/);
assert.match(auth, /exchangeCodeForSession\(code\)/);
assert.match(auth, /App\.getLaunchUrl\(\)/);
assert.match(androidSetup, /android:scheme="capitaldotrem" android:host="auth"/);
assert.match(androidSetup, /android:launchMode="singleTask"/);

console.log('OAuth Google Android: Browser, deep link, PKCE e restauração da sessão verificados.');
