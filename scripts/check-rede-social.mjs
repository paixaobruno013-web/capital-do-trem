import { readFile } from 'node:fs/promises';
const html=await readFile(new URL('../rede.html',import.meta.url),'utf8');
const js=await readFile(new URL('../rede.js',import.meta.url),'utf8');
const nav=await readFile(new URL('../mobile-bottom-nav.js',import.meta.url),'utf8');
const homeFeed=await readFile(new URL('../home-feed.js',import.meta.url),'utf8');
const checks=[
[html.includes('stat-posts')&&html.includes('stat-followers')&&html.includes('stat-following'),'Perfil mostra publicações, seguidores e seguindo'],
[html.includes('post-file')&&html.includes('accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"'),'Publicação aceita foto e vídeo'],
[html.includes('song-list')&&html.includes('media-list')&&html.includes('people-list'),'Áreas de músicas, mídias e busca existem'],
[js.includes("from('profile_follows')")&&js.includes("from('posts')")&&js.includes("from('post_media')"),'Rede usa tabelas de perfis, seguidores, publicações e anexos'],
[js.includes('getPublishedSongs')&&js.includes('musicPlayer.setCatalog(allSongs)')&&js.includes('musicPlayer.playSong(song)'),'Catálogo carrega faixas publicadas no player musical compartilhado'],
[js.includes('getPublicProfiles')&&js.includes('toggleFollow'),'Busca lista perfis públicos e permite seguir'],
[js.includes('showFollowDirectory')&&js.includes("eq(kind==='followers'?'followed_id':'follower_id',userId)")&&js.includes('profile-follow-directory')&&html.includes('id="stat-followers-wrap"')&&html.includes('id="stat-following-wrap"'),'Contadores de seguidores e seguindo abrem diretórios públicos'],
[html.includes('<button type="button" class="profile-stat profile-stat-clickable" id="stat-followers-wrap"')&&html.includes('<button type="button" class="profile-stat profile-stat-clickable" id="stat-following-wrap"'),'Seguidores e seguindo são botões acessíveis e acionáveis por toque'],
[js.includes('showFollowDirectory(kind,p.user_id,wrap)')&&js.includes("event.key==='Escape'")&&js.includes("trigger?.setAttribute('aria-expanded','true')"),'Lista anuncia o estado aberto, recebe foco e fecha com Escape'],
[js.includes("status.setAttribute('aria-live','polite')")&&js.includes("Number(error?.status)===402"),'Lista informa carregamento e bloqueio temporário do serviço de dados'],
[js.includes("select('user_id,display_name,username')")&&js.includes("person?.username?'@'+person.username:''"),'Mural de mídias identifica nome e usuário do autor'],
[(js.match(/media-search'\)\.addEventListener/g)||[]).length===1,'Busca de mídias possui apenas um listener'],
[js.includes('buildProfileMediaActions')&&js.includes('makeProfilePostMediaOpenable')&&js.includes('profile-media-tile'),'Perfil exibe miniaturas individuais em grade e abre mídias com ações sociais no visualizador'],
[js.includes("el.preload='none'")&&js.includes('el.dataset.mediaSrc=url')&&js.includes('el.dataset.mediaSrc||el.currentSrc||el.src')&&!js.includes("el.preload='metadata'")&&!js.includes('el.load()'),'Grade de vídeos do perfil não baixa MP4s para gerar miniaturas; abre sob toque explícito'],
[js.includes("add('❤️ Curtir'")&&js.includes("add('💬 Comentar'")&&js.includes('Fazer download da foto')&&js.includes('Fazer download do vídeo'),'Curtida, comentário e download são oferecidos ao abrir a mídia'],
[html.includes('.profile-post-card')&&html.includes('.profile-post-caption'),'Cartões de publicações do perfil têm estilo próprio'],
[js.includes('capital-do-trem-social')&&js.includes("bucket_id:'capital-do-trem-social'")&&js.includes('50*1024*1024')&&js.includes('10*1024*1024'),'Upload social usa bucket privado e limites por tipo'],
[js.includes('createSignedUrls')&&js.includes('resolveMediaUrls')&&js.includes('bucket_id'),'Feed, perfil e mural geram URLs assinadas do bucket correto'],
[html.includes('./mobile-bottom-nav.js')&&!nav.includes("label: 'Chat'")&&nav.includes("label: 'Perfil'")&&nav.includes("label: 'Músicas'")&&nav.includes("label: 'Pesquisa'")&&html.includes('id="eventos"')&&html.includes('./index.html#eventos'),'Chat fica fora da barra de apresentação; a área de eventos permanece acessível sem atalho superior'],
[js.includes('song-preview-button')&&js.includes('musicPlayer.playSong(song)')&&js.includes('Ouvir no player 3D'),'Músicas usam o player 3D compartilhado'],
[js.includes('createCapitalMusicPlayer')&&js.includes("from './capital-music-player.bundle.js'")&&js.includes('onRefreshAudio:song=>api.getSongPlaybackUrl(song.id)')&&!js.includes("const audio=document.createElement('audio')")&&js.includes("switchTab('musicas');musicPlayer.playSong(song)"),'Catálogo e playlists mantêm um único player compartilhado com renovação do link e reprodução pelo perfil'],
[html.includes('#feed-list .post-media')&&html.includes('aspect-ratio:1/1')&&html.includes('object-fit:cover'),'Feed apresenta fotos e vídeos em prévia quadrada']
];
for(const [ok,msg] of checks){if(!ok)throw new Error(msg);console.log('OK',msg)}


const rede = await readFile(new URL('../rede.html', import.meta.url), 'utf8');
const redeJs = await readFile(new URL('../rede.js', import.meta.url), 'utf8');
if (!rede.includes('id="cover-preset"') || !redeJs.includes('function makeCoverPreset') || !redeJs.includes("cover_url:makeCoverPreset(coverPreset)")) throw new Error('Personalização de capa por opções do sistema ausente.');
if (!rede.includes('id="pending-song-list"') || !redeJs.includes('async function loadMyPendingSongs') || !redeJs.includes('renderPendingSongs')) throw new Error('Prévia das músicas em análise ausente.');
console.log('Perfis com capas do sistema e prévias das músicas em análise conferidos.');

if (!redeJs.includes("profileLink.href='./rede.html?perfil='+encodeURIComponent(post.author_id)") || !redeJs.includes('profileLink.append(img,name)')) throw new Error('Feed não permite abrir o perfil do autor.');
console.log('Feed direciona para o perfil público de cada autor.');

if(!html.includes('profile-stat')||!html.includes('publicações')||!html.includes('seguidores')||!html.includes('seguindo')||!js.includes("placeholder='Buscar por nome ou @usuário…'")||!js.includes('pageSize=500'))throw new Error('Estatísticas compactas e pesquisa nas listas de seguidores ausentes.');
console.log('Contadores compactos e pesquisa de seguidores/seguindo conferidos.');

if(!js.includes('const feedAutoplayAllowed=()=>false;')||!homeFeed.includes('const feedAutoplayAllowed=()=>false;')||!js.includes("el.preload='none'")||!homeFeed.includes("video.preload='none';"))throw new Error('Proteção de tráfego: vídeos do feed devem aguardar reprodução manual e usar preload none.');
console.log('Proteção de tráfego: reprodução manual e carregamento sob demanda conferidos.');


const profileEditorChecks = [
  [!html.includes('id="cover-preset"') && !js.includes('coverPreset'), 'Editor não exibe opções extras de capa'],
  [html.includes('id="profile-edit"') && html.includes('id="profile-settings-menu"'), 'Editor e menu de configurações existem separadamente'],
  [html.includes('<section class="card profile-edit-details" id="profile-edit" hidden') && !html.includes('<details class="card profile-edit-details" id="profile-edit"'), 'Editor é uma área independente, sem abrir como menu de configurações'],
  [['edit-name','edit-username','edit-city','edit-bio','edit-avatar','edit-cover','save-profile'].every(id => html.includes('id="'+id+'"')), 'Editor contém nome, @usuário, cidade, descrição, foto, capa e salvar'],
  [html.includes('for="edit-avatar"') && html.includes('for="edit-cover"') && html.includes('accept="image/jpeg,image/png,image/webp"'), 'Botões de foto e capa estão ligados à galeria do celular'],
  [js.includes("menu=$('profile-settings-menu');if(menu){menu.open=false;menu.removeAttribute('open')}") && js.includes("editor.hidden=false") && js.includes("editor.scrollIntoView") && js.includes("event.stopPropagation()"), 'Botão Editar fecha os três pontinhos e abre diretamente o formulário'],
  [js.includes("['edit-name',profile.display_name||'']") && js.includes("['edit-username',profile.username||'']") && js.includes("['edit-city',profile.city||'']") && js.includes("['edit-bio',profile.bio||'']"), 'Campos do editor são preenchidos com os dados salvos'],
  [js.includes("previewGalleryImage(avatarPicker,profileAvatarPreview,'avatar')") && js.includes("previewGalleryImage(coverPicker,profileCoverPreview,'cover')") && js.includes('URL.createObjectURL(file)'), 'Fotos escolhidas exibem prévia antes de salvar'],
  [js.includes('api.uploadMyAvatar(file)') && js.includes('api.saveMyAvatar({type:\'photo\',path:uploaded.path})') && js.includes('api.uploadMyCover(file)'), 'Foto e capa usam os serviços de envio e salvamento do perfil'],
  [js.includes("$('save-profile').addEventListener('click'") && js.includes('api.saveMyBasicProfile') && js.includes("const editor=$('profile-edit');if(editor)editor.hidden=true") && js.includes("notice('global-status','Perfil atualizado e informações salvas!')"), 'Botão Salvar persiste os dados e informa o resultado'],
  [js.includes("file.size>5*1024*1024") && js.includes("Escolha uma imagem JPG, PNG ou WebP da galeria."), 'Editor valida formato e limite de tamanho das imagens']
];
for (const [ok, message] of profileEditorChecks) {
  if (!ok) throw new Error('Editor de perfil: ' + message);
  console.log('OK', message);
}
