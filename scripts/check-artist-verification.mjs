import { readFile } from 'node:fs/promises';
const [home, profile, auth, schema, chat, admin] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../rede.js', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/auth.js', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'),
  readFile(new URL('../bate-papo.html', import.meta.url), 'utf8'),
  readFile(new URL('../admin.html', import.meta.url), 'utf8')
]);
const checks = [
  [auth.includes("export async function getPublishedArtists()") && auth.includes(".eq('status', 'published')"), 'A vitrine precisa consultar somente artistas aprovados.'],
  [home.includes("verified.setAttribute('aria-label','Artista verificado')"), 'O selo público precisa ter rótulo acessível.'],
  [profile.includes("const isArtist=p.account_type==='artist'") && profile.includes('verifiedSeal.hidden=!(isArtist||isAdminProfile)') && profile.includes('profile-verified-seal'), 'Todo perfil com tipo artista deve exibir o selo automaticamente, sem depender de ficha publicada.'],
  [profile.includes("['edit-account-type',profile.account_type==='artist'?'artist':'user']") && profile.includes("account_type:$('edit-account-type').value==='artist'?'artist':'user'") && (await readFile(new URL('../rede.html', import.meta.url), 'utf8')).includes('id="edit-account-type"'), 'O editar perfil deve permitir corrigir o tipo de conta para Artista MC/DJ e salvar a escolha.'],
  [auth.includes('export async function getModerationQueue()') && auth.includes('export async function moderateItem(') && auth.includes("if (!(await isCurrentUserAdmin())) throw new Error('Acesso administrativo não autorizado.')"), 'A moderação de artistas deve exigir administrador.'],
  [schema.includes('create policy "artists_insert_own_pending"') && schema.includes('with check (user_id = (select auth.uid()) and status = \'pending\')'), 'O artista só pode criar a própria ficha como pendente.'],
  [schema.includes('create policy "artists_update_own_or_admin"') && schema.includes("(user_id = (select auth.uid()) and status = 'pending')\n    or (select private.is_admin())"), 'O artista não pode aprovar a própria ficha; somente administrador pode publicar.'],
  [admin.includes('auth.getModerationQueue()') && (admin.includes('auth.moderateItem(kind,item.id,next,reason)') || admin.includes('auth.moderateItem(kind,item.id,next)')), 'O painel administrativo precisa usar a fila e a ação protegida de moderação.'],
  [auth.includes("export async function getPublicProfiles()") && auth.includes(".eq('is_public', true)"), 'A faixa de contatos online deve listar somente perfis públicos.'],
  [!chat.includes('id="fazer-amigos"') && !chat.includes('id="open-friends-profile"'), 'A descoberta por localização deve permanecer removida do FALA UAI.']
];
for (const [ok, message] of checks) if (!ok) throw new Error(message);
console.log('Verificação de artistas, selo administrativo, RLS e privacidade da descoberta de amizades conferidos.');
