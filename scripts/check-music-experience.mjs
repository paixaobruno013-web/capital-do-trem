import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [html, auth, player, persistent, upload, playlists, css, build, account] = await Promise.all([
  read('index.html'), read('supabase/auth.js'), read('capital-music-player.js'),
  read('persistent-music-player.js'), read('music-upload.js'), read('music-playlists.js'),
  read('capital-futurista.css'), read('scripts/prepare-web.mjs'), read('conta.html')
]);

const checks = [
  ['Feed composer offers published music from all profiles and clip selection', html.includes('id="home-feed-music-toggle"') && html.includes('id="home-feed-music-select"') && html.includes('id="home-feed-music-start"') && html.includes('id="home-feed-music-duration"')],
  ['Feed composer previews and saves selected music clip only with photo publication', (await read('home-feed.js')).includes('getPublishedSongs()') && (await read('home-feed.js')).includes("from('post_music').insert") && (await read('home-feed.js')).includes('Para anexar música no Feed, escolha também uma foto.' )],
  ['music page and published catalog are present', html.includes('id="musicas"') && html.includes('id="published-song-catalog"')],
  ['public catalog falls back to the published browser player bundle when the local build artifact is absent', html.includes("await import('./capital-music-player.bundle.js')") && html.includes('https://cdn.jsdelivr.net/gh/paixaobruno013-web/capital-do-trem@main/capital-music-player.bundle.js') && html.includes('api.getPublishedSongs()')],
  ['playlist renderer targets the existing HTML list', html.includes('id="music-playlists-list"') && (await read('index.html')).includes("getElementById('music-playlists-list')")],
  ['music catalog initializes Supabase and loads published tracks', html.includes("api.initSupabase()") && html.includes('api.getPublishedSongs()')],
  ['public catalog renders before private playlist and library requests', html.includes('renderPublicMusicImmediately(songs)') && html.indexOf('renderPublicMusicImmediately(songs)') < html.indexOf('try{await refreshPlaylists();')],
  ['public catalog renders immediately and continues into account-specific features without early exit', html.includes('renderPublicMusicImmediately(songs)') && html.indexOf('renderPublicMusicImmediately(songs)') < html.indexOf('let userPlaylists=[];') && html.includes('api.getMySongs()') && html.includes('api.getMyMusicLibrary()')],
  ['published tracks receive signed audio URLs', auth.includes('export async function getPublishedSongs()') && auth.includes('createSignedUrls(paths, 60 * 60)')],
  ['catalog rows have play controls connected to the persistent player', html.includes('musicPlayer.playSong(') && html.includes('music-play-button')],
  ['catalog cards appear without waiting for per-track social requests', html.includes("container.append(card);\n   let liked=false;\n   api.getSongSocial(song.id).then")],
  ['player supports catalog, playlists, queue and direct playback', player.includes('function setCatalog(') && player.includes('function setPlaylists(') && player.includes('function playSong(') && player.includes('audio.play()')],
  ['player advances automatically through the catalog after a track ends, restoring a missing catalog queue', player.includes("for(const deck of [audio,standby])deck.addEventListener('ended'") && player.includes('queueIsCatalog&&catalog.length>1') && player.includes('if(queue.length>1||(queueIsCatalog&&catalog.length>1)){step(1);return;}') && player.includes('if((queue.length>1||(queueIsCatalog&&catalog.length>1))&&!transition&&audio.duration-audio.currentTime<=CROSSFADE_SECONDS)beginTransition()')],
  ['next and previous controls move between catalog tracks even if a stale one-item queue remains', player.includes('if(queue.length<2&&queueIsCatalog&&catalog.length>1)') && player.includes('previous.addEventListener(\'click\',()=>step(-1))') && player.includes('next.addEventListener(\'click\',()=>step(1))')],

  ['player uses two independent audio decks for real overlap', player.includes('let standby=document.createElement(\'audio\')') && player.includes('shell.append(progressWrap,controls,status,audio,standby)')],
  ['crossfade duration is configured to exactly seven seconds', player.includes('const CROSSFADE_SECONDS=7') && player.includes('audio.duration-audio.currentTime<=CROSSFADE_SECONDS')],
  ['seven-second transition restores the full catalog queue before preparing the next track', player.includes('function beginTransition(){') && player.includes('if(queue.length<2&&queueIsCatalog&&catalog.length>1)') && player.includes('prepareStandby()')],
  ['next track is preloaded before the transition', player.includes('function prepareStandby()') && player.includes('standby.load()') && player.includes('prepareStandby();')],
  ['crossfade changes both deck volumes progressively', player.includes('audio.volume=isMuted?0:1-progress') && player.includes('standby.volume=isMuted?0:progress')],
  ['fade begins only after the next audio deck starts successfully', player.includes('armed:false') && player.includes('transition.armed=true') && player.includes('if(transition?.armed)')],
  ['end-of-track promotion waits for a pending standby start instead of restarting the next track', player.includes('transition.outgoingEnded=true') && player.includes("status.textContent='Aguardando a próxima faixa avançar…';return;") && player.includes('if(transition.outgoingEnded||audio.ended)tryPromoteAfterOutgoingEnded()')],
  ['completed transition promotes the already-playing standby deck and swaps references before stopping the old deck', player.includes('function promoteStandby()') && player.includes('audio=incoming;') && player.includes('standby=outgoing;') && player.includes('index=(index+1)%queue.length')],
  ['crossfade handoff stops the outgoing deck before changing visible and native metadata', player.includes('audio=incoming;') && player.includes('standby=outgoing;') && player.includes('standby.volume=0;') && player.includes('standby.pause();') && player.includes("title.textContent=song.title||'Faixa sem título'") && player.includes("artist.textContent=song.artist_name||'Artista da comunidade'")],
  ['crossfade promotion preserves the already-advanced incoming playhead without resetting it', player.includes('function promoteStandby(){') && player.includes('const promotedPosition=Math.max(0,Number(incoming.currentTime)||0)') && player.includes('elapsed.textContent=formatTime(promotedPosition)') && !player.includes('audio.currentTime=promotedPosition')],
  ['Android handoff keeps the already-playing incoming deck running without calling play again or reloading it', (()=>{const start=player.indexOf('function promoteStandby(){'),end=player.indexOf('\n const nativeMediaSession',start),handoff=player.slice(start,end);return start>=0&&end>start&&handoff.includes('audio=incoming;')&&handoff.includes('standby=outgoing;')&&!handoff.includes('.play()')&&!handoff.includes('.load()')&&!handoff.includes('removeAttribute(\'src\')')&&handoff.includes("setNativeState('playing')")&&handoff.includes('prepareStandby();')})()],
  ['manual track changes cancel any active transition', player.includes('function cancelTransition()') && player.includes('function step(amount){') && player.includes('if(queue.length<2&&queueIsCatalog&&catalog.length>1)') && player.includes('cancelTransition();index=(index+amount+queue.length)%queue.length;setCurrent(current(),{autoplay:true});')],
  ['pause and resume preserve the in-progress crossfade', player.includes('if(transition)standby.pause()') && (player.includes('if(transition&&standby.paused)await standby.play()') || player.includes('if(transition&&standby.paused)return standby.play()'))],
  ['unexpected Android pause during crossfade hands off to the already-playing incoming deck instead of pausing it', player.includes('pauseRequested=false') && player.includes('transition.pauseHandoff=true') && player.includes('if(transition.pauseHandoff&&incomingHasAdvanced()){promoteStandby();return;}') && player.includes("['pause',()=>pauseCurrent()]") && player.includes('function pauseCurrent(){')],
  ['failed standby audio cancels fade instead of promoting a broken track', player.includes('transitionFailed=true') && player.includes('if(transition&&transitionFailed){cancelTransition();audio.volume=1;}')],
  ['seek cancels fade and restores active deck volume', player.includes("range.addEventListener('input'") && player.includes('cancelTransition();audio.volume=1;')],

  ['catalog replacement keeps the active song and invalidates a stale crossfade deck when the next song changes', player.includes('const previousNextId=String(previousNext?.id??\'\')') && player.includes('const activeId=String(activeSong?.id??audio.dataset.currentSongId??\'\')') && player.includes('const standbyMatches=Boolean(nextSong)') && player.includes('audio.volume=1;standby.pause();standby.volume=0;') && player.includes('if(transition&&(catalogNextChanged||!standbyMatches)){') && player.includes('cancelTransition();\n    prepareStandby();')],
  ['choosing the already playing track does not restart it', player.includes('audio.dataset.currentSongId===songId') && player.includes('audio.dataset.currentSongUrl===url') && player.includes('if(autoplay&&audio.paused)return playCurrent()')],
  ['choosing a different catalog track keeps the full catalog queue', player.includes("catalogSelect.addEventListener('change'") && player.includes('setQueue(playable,start,{autoplay:true})')],
  ['player reports audio loading errors accessibly', player.includes("for(const deck of [audio,standby])deck.addEventListener('error'") && player.includes('Não foi possível carregar esta música.')],
  ['player supports Android lock-screen media controls', player.includes('navigator.mediaSession') && player.includes('setActionHandler')],
  ['native Android media session starts foreground playback and publishes controls', player.includes("setNativeState('playing')") && player.includes("setNativeState('paused')") && player.includes("['nexttrack',()=>step(1)]") && player.includes("['previoustrack',()=>step(-1)]")],
  ['native Android detection uses the Capacitor API instead of an optional window global', player.includes("import { Capacitor } from '@capacitor/core'") && player.includes("Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='android'")],
  ['crossfade waits for a late standby start instead of falling back to a fresh track at the outgoing ended event', player.includes('outgoingEnded:false') && player.includes('if(transition.outgoingEnded||audio.ended)tryPromoteAfterOutgoingEnded()') && player.includes('function incomingHasAdvanced()') && player.includes('MIN_INCOMING_PLAYHEAD_SECONDS=0.15') && player.includes('function tryPromoteAfterOutgoingEnded()') && player.includes('event.currentTarget!==standby||!transition') && player.includes('if(progress>=1&&incomingHasAdvanced())') && player.includes("status.textContent='Concluindo a entrada da próxima faixa…';return;")],
  ['Android media plugin refreshes notification actions when its service connection completes', (await read('scripts/configure-android-media.py')).includes('service.updatePossibleActions();') && (await read('scripts/configure-android-media.py')).includes('connection_pattern = re.compile(')],

  ['Android build configures mediaPlayback foreground-service permissions and validates the plugin service', (await read('scripts/configure-android-media.py')).includes('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK') && (await read('scripts/configure-android-media.py')).includes('android.permission.WAKE_LOCK') && (await read('scripts/configure-android-media.py')).includes('MediaSessionService') && (await read('scripts/configure-android-media.py')).includes('android:foregroundServiceType="mediaPlayback"')],
  ['persistent player is mounted and keeps playback visible across screens', html.includes('persistent-music-player.js') && persistent.includes('ct-player-ready')],
  ['floating player can be moved with touch and pointer input', persistent.includes("handle.addEventListener('pointerdown'") && persistent.includes("handle.addEventListener('pointermove',move)") && persistent.includes('setPointerCapture')],
  ['floating player position survives navigation and app restarts', persistent.includes("localStorage.setItem('ct-player-offset-x'") && persistent.includes("localStorage.setItem('ct-player-offset-y'") && persistent.includes("localStorage.getItem('ct-player-offset-y'")],
  ['compact player is translucent and can be expanded accessibly', persistent.includes('ct-player-compact') && persistent.includes('rgba(8,8,10,.48)') && persistent.includes("setAttribute('aria-pressed'") && persistent.includes('Expandir player')],
  ['player movement is constrained to the visible screen', persistent.includes('innerWidth-playerWidth') && persistent.includes('innerHeight*.62') && persistent.includes('addEventListener(\'resize\'')],
  ['player drag control has an accessible label and reduced-motion fallback', persistent.includes('Arraste para mover') && persistent.includes('@media(prefers-reduced-motion:reduce)')],
  ['music upload validates title, artist, file type and size', upload.includes('titleInput.value.trim()') && auth.includes('export async function uploadMySong') && auth.includes('50 * 1024 * 1024')],
  ['Android file-picker return restores the music tab after WebView recreation', (await read('file-picker-guard.js')).includes('ACTIVE_PAGE_KEY') && (await read('file-picker-guard.js')).includes("classList.toggle('active',item===page)") && (await read('file-picker-guard.js')).includes("localStorage.setItem(ACTIVE_PAGE_KEY,activePage)") && (await read('file-picker-guard.js')).includes("Não limpe o marcador aqui")],
  ['restored music page is synchronized with the main navigation state', html.includes("window.addEventListener('capital:page-restored'") && html.includes('if(restoredPage)go(restoredPage);')],
  ['selected audio is saved locally and restored after Android WebView recreation', upload.includes('indexedDB.open(AUDIO_DRAFT_DB, 1)') && upload.includes('new File([draft.blob]') && upload.includes('new DataTransfer()') && upload.includes('await clearAudioDraft()')],
  ['oversized replacement selection clears any older local audio draft', upload.includes("if (file.size > 50 * 1024 * 1024)") && upload.includes("await clearAudioDraft();\n      status.textContent = file.name + ' • arquivo acima do limite de 50 MB.'")],
  ['playlist manager supports create, add, reorder and delete', playlists.includes('createMyPlaylist') && playlists.includes('addSongToMyPlaylist') && playlists.includes('moveSongInMyPlaylist') && playlists.includes('deleteMyPlaylist')],
  ['music screen uses black/red compact catalog styling', css.includes('#musicas .music-catalog-panel') && css.includes('#musicas #published-song-catalog>.music-track-row') && css.includes('background:#242424')],
  ['owner edit/delete controls carry the class preserved by public catalog CSS', html.includes("ownerTools.className='social ownerTools'") && html.includes('#musicas .music-track-row>.ownerTools{grid-column:1/-1}')],
  ['admin upload shortcuts and own-songs panel are not forcibly hidden by public catalog styling', !css.includes('#musicas>.music-quick-actions') && !css.includes('#musicas>#my-uploaded-songs-panel')],
  ['public catalog is rendered from the same published song list regardless of account role', html.includes('songs=await api.getPublishedSongs()') && html.includes('renderPublicMusicImmediately(songs)') && html.includes('for(const song of songs)') && html.includes('const ownedSong=mySongsById.get(song.id)')],
  ['public catalog rendering does not wait for per-track IndexedDB lookups', html.includes('renderPublicMusicImmediately(songs)') && html.includes('getOfflineMusic(song.id).then(saved=>') && !html.includes('try{offlineTrack=await getOfflineMusic(song.id)')],

  ['Google sign-in button uses the official multicolor Google mark and keeps the existing OAuth action', account.includes('id="google-sign-in"') && account.includes('viewBox="0 0 48 48"') && account.includes('fill="#4285F4"') && account.includes('fill="#34A853"') && account.includes('fill="#FBBC05"') && account.includes('fill="#EA4335"') && account.includes('signInWithGoogleAccount')],
  ['all music runtime modules are copied into Android web bundle', build.includes("'capital-music-player.js'") && build.includes("'persistent-music-player.js'") && build.includes("'music-upload.js'") && build.includes("'music-playlists.js'")]
];

checks.push(
  ['failed song upload attempts to remove a partial Storage object before returning the error', (()=>{const start=auth.indexOf('export async function uploadMySong('),end=auth.indexOf('export async function getMySongs(',start),block=auth.slice(start,end);return start>=0&&end>start&&block.includes('catch (uploadError)')&&block.includes("remove([path])")&&block.includes('throw uploadError;')})()]
);

checks.push(
  ['notification pause always stops both audio decks and synchronizes the visible and native paused state', (()=>{const start=player.indexOf('function pauseCurrent(){'),end=player.indexOf('function setCurrent(',start),block=player.slice(start,end);return start>=0&&end>start&&block.includes('pauseRequested=true')&&block.includes('audio.pause()')&&block.includes('standby.pause()')&&block.includes("shell.classList.remove('is-playing')")&&block.includes("play.textContent='▶'")&&block.includes("setNativeState('paused')")&&block.includes("navigator.mediaSession.playbackState='paused'")&&!block.includes('pauseRequested=!audio.paused')})()],
  ['Android notification exposes Play, pause, previous and next actions', player.includes("['play',()=>playCurrent()]")&&player.includes("['pause',()=>pauseCurrent()]")&&player.includes("['previoustrack',()=>step(-1)]")&&player.includes("['nexttrack',()=>step(1)]")&&player.includes('MediaSession.setActionHandler')],
  ['Android notification artwork uses the official HTTPS Capital do Trem app icon', player.includes('NATIVE_ARTWORK_URL')&&player.includes('https://raw.githubusercontent.com/paixaobruno013-web/capital-do-trem/main/assets/pwa-icon-512.png')&&player.includes("album:'Capital do Trem'")],
  ['Android notification actions register without awaiting persistent callbacks or blocking playback', player.includes('nativeHandlersPromise=Promise.resolve(true)')&&player.includes('if(nativeMediaSession)configureNativeMediaSession();await audio.play();')&&!player.includes('if(nativeMediaSession)await configureNativeMediaSession()')]
);

for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name);
const failed = checks.filter(([, ok]) => !ok);
if (failed.length) {
  console.error(failed.length + ' music experience check(s) failed.');
  process.exit(1);
}
console.log('Music experience checks passed: ' + checks.length + '/' + checks.length + '.');

const feedSource=await readFile(new URL('../home-feed.js',import.meta.url),'utf8');
if(!html.includes('id="home-feed-open"')||!html.includes('id="home-feed-composer-fields"')||!feedSource.includes('setComposerExpanded(true)')||!feedSource.includes('setComposerExpanded(false)'))throw new Error('Publicação compacta e expansível do Feed ausente.');
if(!html.includes('home-feed-music-toggle')||!html.includes('home-feed-media')||!feedSource.includes('cropImageToSquare'))throw new Error('Opções de mídia, música ou corte do Feed ausentes.');
console.log('Feed compacto com expansão, galeria, música e corte de foto conferido.');
