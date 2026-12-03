import fs from 'node:fs';
import assert from 'node:assert/strict';

const account = fs.readFileSync('conta.html', 'utf8');
const auth = fs.readFileSync('supabase/auth.js', 'utf8');

assert.match(auth, /signInWithOAuth\(\{[\s\S]*?provider:\s*'google'[\s\S]*?redirectTo/, 'O login Google deve usar o callback autorizado do aplicativo.');
assert.match(account, /oauthReturnQuery\.has\('code'\)/, 'O callback deve reconhecer o retorno OAuth por código.');
assert.match(account, /oauthReturnHash\.has\('access_token'\)/, 'O callback deve reconhecer o retorno OAuth por token.');
assert.match(account, /Boolean\(currentSession\?\.user\)[\s\S]*?window\.location\.replace\('\.\/'\)/, 'Depois de confirmar a sessão Google, o usuário deve voltar à tela principal.');
assert.match(account, /auth\.watchAuthChanges\(\(\{event,session\}\) =>/, 'A sessão deve continuar sincronizada após o retorno de autenticação.');

console.log('Google OAuth: retorno confirmado com sessão válida para a tela principal verificado.');
