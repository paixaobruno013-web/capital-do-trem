import { readFile } from 'node:fs/promises';
const [home, profile, profileScript, chat] = await Promise.all([
 readFile(new URL('../index.html', import.meta.url), 'utf8'),
 readFile(new URL('../rede.html', import.meta.url), 'utf8'),
 readFile(new URL('../rede.js', import.meta.url), 'utf8'),
 readFile(new URL('../bate-papo.html', import.meta.url), 'utf8')
]);
const musicArea = home.match(/<section class="page" id="musicas">[\s\S]*?(?=<section class="page"|$)/)?.[0] || '';
const musicBanner = musicArea.match(/<section class="music-section-banner"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
const musicCover = musicArea.match(/<section id="music-cover-area"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
const checks = [
 ['Feed social é a página inicial e aparece na navegação', /data-page="inicio"[^>]*>⌂ Feed/.test(home) && /id="home-community-feed"/.test(home)],
 ['área Músicas permanece sem banner e mantém o catálogo', !musicArea.includes('music-section-banner') && !musicArea.includes('music-section-banner-image') && musicArea.includes('id="published-song-catalog"') && musicArea.includes('Todas as músicas')],
 ['gerenciador de capa musical removido sem afetar a biblioteca', !musicCover && !musicArea.includes('music-cover-upload') && !musicArea.includes('music-cover-controls') && musicArea.includes('music-library')],
 ['Pesquisa de pessoas restaurada; vídeos externos seguem desativados e Feed permanece', home.includes('id="pesquisa"') && home.includes('data-page="pesquisa"') && home.includes('research-people-query') && home.includes('research-search-icon') && home.includes('getPublishedSongs()') && !home.includes('research-go-music') && !home.includes('id="explore-video-library"') && !home.includes('./youtube-feed.js') && !home.includes('class="card home-youtube"') && home.includes('id="pesquisa"')],
 ['telas Eventos e Comunidade e seus atalhos foram removidos do app', !home.includes('id="eventos"') && !home.includes('id="comunidade"') && !home.includes('data-go="eventos"') && !home.includes('data-go="comunidade"') && !home.includes('id="home-event-feed"') && !home.includes('id="event-social-composer"')],
 ['Chat fica fora da apresentação e suas telas encaminham à página inicial sem apagar dados', !home.includes('class="nav-chat"') && !home.includes('mensagens.html?user=') && chat.includes("location.replace('./index.html')") && !/class="card home-friends"/.test(home)],
 ['perfil oferece abas separadas para fotos e vídeos', /data-profile-view="photos"[^>]*aria-label="Fotos"/.test(profile) && /data-profile-view="videos"[^>]*aria-label="Vídeos"/.test(profile)],
 ['aba Fotos não mistura vídeos e aba Vídeos filtra apenas vídeos', profileScript.includes("const visibleMedia=media.filter(m=>view==='videos'?m.media_type==='video':view==='photos'?m.media_type!=='video':true)")],
];
for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO ') + name);
if (checks.some(([, ok]) => !ok)) process.exit(1);
console.log(checks.length + ' verificações de organização das telas aprovadas.');
