import { readFile } from 'node:fs/promises';
const [home, profile, profileScript, chat] = await Promise.all([
 readFile(new URL('../index.html', import.meta.url), 'utf8'),
 readFile(new URL('../rede.html', import.meta.url), 'utf8'),
 readFile(new URL('../rede.js', import.meta.url), 'utf8'),
 readFile(new URL('../bate-papo.html', import.meta.url), 'utf8')
]);
const discovery = home.match(/<section class="page" id="pesquisa">[\s\S]*?<section class="page" id="eventos">/)?.[0] || '';
const musicArea = home.match(/<section class="page" id="musicas">[\s\S]*?<section class="page" id="amigos">/)?.[0] || '';
const musicBanner = musicArea.match(/<section class="music-section-banner"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
const musicCover = musicArea.match(/<section id="music-cover-area"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
const checks = [
 ['Feed social é a página inicial e aparece na navegação', /data-page="inicio"[^>]*>⌂ Feed/.test(home) && /id="home-community-feed"/.test(home)],
 ['capa original fixa de Músicas aparece antes do catálogo', musicBanner.includes('id="music-section-banner-image"') && musicBanner.includes('src="./assets/banner-speakers.webp"') && musicArea.indexOf('music-section-banner')<musicArea.indexOf('id="published-song-catalog"') && musicArea.includes('id="published-song-catalog"') && musicArea.includes('Todas as músicas')],
 ['gerenciador de capa musical removido sem afetar a biblioteca', !musicCover && !musicArea.includes('music-cover-upload') && !musicArea.includes('music-cover-controls') && musicArea.includes('music-library')],
 ['Pesquisa encontra somente perfis públicos do aplicativo e não incorpora vídeos externos', home.includes('id="pesquisa"') && home.includes('data-page="pesquisa"') && home.includes('id="research-people-query"') && home.includes('getPublicProfiles()') && home.includes('profile_follows') && home.includes('./mensagens.html?user=') && !discovery.includes('youtube.com/embed') && !discovery.includes('instagram.com')],
 ['Comunidade permanece acessível pelo atalho do Feed e lista perfis públicos', home.includes('id="comunidade"') && home.includes('data-go="comunidade"') && home.includes('id="community-profiles"') && home.includes("document.getElementById('community-profiles')") && home.includes('module.getPublicProfiles()')],
 ['grupo oficial e perfis para contatos privados ficam no Chat, sem descoberta por localização', /id="open-group-card"/.test(chat) && /id="chat-profile-rail"/.test(chat) && !/id="fazer-amigos"|id="open-friends-profile"/.test(chat) && !/class="card home-friends"/.test(home)],
 ['perfil oferece abas separadas para fotos e vídeos', /data-profile-view="photos"[^>]*aria-label="Fotos"/.test(profile) && /data-profile-view="videos"[^>]*aria-label="Vídeos"/.test(profile)],
 ['aba Fotos não mistura vídeos e aba Vídeos filtra apenas vídeos', profileScript.includes("const visibleMedia=media.filter(m=>view==='videos'?m.media_type==='video':view==='photos'?m.media_type!=='video':true)")],
];
for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO ') + name);
if (checks.some(([, ok]) => !ok)) process.exit(1);
console.log(checks.length + ' verificações de organização das telas aprovadas.');
