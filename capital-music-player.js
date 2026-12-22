import { Capacitor } from '@capacitor/core';
import { MediaSession } from '@capgo/capacitor-media-session';
const NATIVE_ARTWORK_URL='https://raw.githubusercontent.com/paixaobruno013-web/capital-do-trem/main/assets/pwa-icon-512.png';
const byId=id=>document.getElementById(id);
const formatTime=value=>{if(!Number.isFinite(value)||value<0)return '0:00';const m=Math.floor(value/60),s=Math.floor(value%60);return m+':'+String(s).padStart(2,'0')};
function safeAudioUrl(value){try{const url=new URL(value,location.href);return ['https:','http:','blob:'].includes(url.protocol)?url.href:''}catch{return ''}}
export function createCapitalMusicPlayer(rootId,{showPlaylists=false,onPlay=null,onRefreshAudio=null}={}){
 const root=typeof rootId==='string'?byId(rootId):rootId;if(!root)return null;
 root.replaceChildren();root.classList.add('ct-player-host');
 const shell=document.createElement('section');shell.className='ct-player-shell';shell.setAttribute('aria-label','Player musical Capital do Trem');
 const top=document.createElement('div');top.className='ct-player-topline';const brand=document.createElement('span');brand.textContent='CAPITAL DO TREM • MUSIC EXPERIENCE';const live=document.createElement('span');live.className='ct-player-live';live.textContent='● PLAYER';top.append(brand,live);
 const stage=document.createElement('div');stage.className='ct-player-stage';
 const artWrap=document.createElement('div');artWrap.className='ct-player-art-wrap';
 const art=document.createElement('div');art.className='ct-player-artwork';art.innerHTML='<span class="ct-art-orbit ct-art-orbit-one"></span><span class="ct-art-orbit ct-art-orbit-two"></span><img class="ct-art-mini-logo" src="./marca.svg" alt="Logo Capital do Trem"><span class="ct-art-triangle">🔺</span><span class="ct-art-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><strong class="ct-art-brand">CAPITAL<br>DO TREM</strong><small class="ct-art-caption">A MÚSICA NÃO PARA</small>';artWrap.append(art);
 const disc=document.createElement('div');disc.className='ct-player-disc';disc.setAttribute('aria-hidden','true');artWrap.append(disc);
 const info=document.createElement('div');info.className='ct-player-info';
 const eyebrow=document.createElement('span');eyebrow.className='ct-player-eyebrow';eyebrow.textContent='TOCANDO AGORA';
 const title=document.createElement('h3');title.className='ct-player-title';title.textContent='Escolha uma música';
 const artist=document.createElement('p');artist.className='ct-player-artist';artist.textContent='Artista da comunidade';
 const artTitle=document.createElement('strong');artTitle.className='ct-art-track-title';artTitle.textContent='SUA PRÓXIMA FAIXA';
 const artArtist=document.createElement('small');artArtist.className='ct-art-track-artist';artArtist.textContent='ARTISTA DA COMUNIDADE';
 art.append(artTitle,artArtist);
 const producer=document.createElement('p');producer.className='ct-player-producer';producer.hidden=true;
 info.append(eyebrow,title,artist,producer);stage.append(artWrap,info);
 const catalogPicker=document.createElement('label');catalogPicker.className='ct-player-playlist-label ct-player-catalog-label';catalogPicker.textContent='MÚSICAS DISPONÍVEIS';const catalogSelect=document.createElement('select');catalogSelect.className='ct-player-playlist ct-player-catalog-select';catalogSelect.setAttribute('aria-label','Escolher música publicada');const catalogPlaceholder=document.createElement('option');catalogPlaceholder.value='';catalogPlaceholder.textContent='Carregando músicas publicadas…';catalogSelect.append(catalogPlaceholder);catalogPicker.append(catalogSelect);shell.append(top,stage,catalogPicker);
 let playlistSelect=null;
 if(showPlaylists){const picker=document.createElement('label');picker.className='ct-player-playlist-label';picker.textContent='SUA PLAYLIST';playlistSelect=document.createElement('select');playlistSelect.className='ct-player-playlist';playlistSelect.setAttribute('aria-label','Escolher playlist');const option=document.createElement('option');option.value='';option.textContent='Carregando playlists…';playlistSelect.append(option);picker.append(playlistSelect);shell.append(picker)}
 const progressWrap=document.createElement('div');progressWrap.className='ct-player-progress-wrap';const range=document.createElement('input');range.type='range';range.min='0';range.max='1000';range.value='0';range.className='ct-player-range';range.setAttribute('aria-label','Posição da música');const times=document.createElement('div');times.className='ct-player-times';const elapsed=document.createElement('span');elapsed.textContent='0:00';const duration=document.createElement('span');duration.textContent='0:00';times.append(elapsed,duration);progressWrap.append(range,times);
 const controls=document.createElement('div');controls.className='ct-player-controls';
 const previous=document.createElement('button');previous.type='button';previous.className='ct-player-control';previous.textContent='⏮';previous.setAttribute('aria-label','Música anterior');
 const play=document.createElement('button');play.type='button';play.className='ct-player-play';play.textContent='▶';play.setAttribute('aria-label','Reproduzir');
 const next=document.createElement('button');next.type='button';next.className='ct-player-control';next.textContent='⏭';next.setAttribute('aria-label','Próxima música');
 const mute=document.createElement('button');mute.type='button';mute.className='ct-player-volume';mute.textContent='🔊';mute.setAttribute('aria-label','Silenciar ou ativar som');
 const fullscreen=document.createElement('button');fullscreen.type='button';fullscreen.className='ct-player-fullscreen';fullscreen.textContent='⛶';fullscreen.title='Expandir o reprodutor';fullscreen.setAttribute('aria-label','Abrir player em tela cheia');fullscreen.setAttribute('aria-pressed','false');
 controls.append(previous,play,next,mute,fullscreen);
 const status=document.createElement('p');status.className='ct-player-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent='Escolha uma faixa para começar a ouvir.';
 let audio=document.createElement('audio');audio.preload='none';audio.hidden=true;let standby=document.createElement('audio');standby.preload='metadata';standby.hidden=true;standby.volume=0;
 shell.append(progressWrap,controls,status,audio,standby);root.append(shell);
 let catalog=[],queue=[],index=0,playlists=[],lastRecordedSongId=null,pendingAudioUrl='',transition=null,isMuted=false,transitionFailed=false,queueIsCatalog=true,pauseRequested=false,pendingRestorePosition=0,pendingRestoreDuration=0,restoredPlayerState=false,restoringPlayerState=false,lastPlayerStateWriteAt=0;
 const CROSSFADE_SECONDS=7;
 const MIN_INCOMING_PLAYHEAD_SECONDS=0.15;
 function cancelTransition(){transition=null;transitionFailed=false;audio.volume=1;standby.pause();standby.volume=0;standby.removeAttribute('src');delete standby.dataset.loadedUrl;standby.load();}
 function prepareStandby(){if(queue.length<2||!current())return false;const nextSong=queue[(index+1)%queue.length];const url=safeAudioUrl(nextSong?.audio_url);if(!url)return false;if(standby.dataset.loadedUrl!==url){standby.pause();standby.src=url;standby.dataset.loadedUrl=url;standby.dataset.songId=String(nextSong.id??'');standby.load();}return true;}
 // Android WebView pode resolver play() antes de o relógio do áudio começar a avançar.
 // Só promovemos o deck recebido depois de confirmar progresso real de reprodução.
 function incomingHasAdvanced(){return !standby.paused&&Number.isFinite(standby.currentTime)&&standby.currentTime>=MIN_INCOMING_PLAYHEAD_SECONDS&&standby.readyState>=2;}
 function tryPromoteAfterOutgoingEnded(){if(!transition||!transition.outgoingEnded||!transition.armed)return false;if(!incomingHasAdvanced()){status.textContent='Aguardando a próxima faixa avançar…';return false;}promoteStandby();return true;}
 function beginTransition(){
  if(transition||!audio.duration||!Number.isFinite(audio.duration))return;
  if(queue.length<2&&queueIsCatalog&&catalog.length>1){
   const activeId=current()?.id??audio.dataset.currentSongId;
   queue=catalog.filter(song=>safeAudioUrl(song.audio_url));
   const activeIndex=queue.findIndex(song=>String(song.id)===String(activeId));
   if(activeIndex>=0)index=activeIndex;
  }
  if(queue.length<2)return;
  transitionFailed=false;
  if(!prepareStandby()||standby.error)return;
  const remaining=audio.duration-audio.currentTime;
  const length=Math.min(CROSSFADE_SECONDS,Math.max(0.5,remaining));
  if(remaining>length+0.15)return;
  standby.currentTime=0;
  standby.volume=0;
  standby.muted=isMuted;
  transition={start:audio.currentTime,length,armed:false,outgoingEnded:false};
  standby.play().then(()=>{
   if(!transition)return;
   transition.start=audio.currentTime;
   transition.armed=true;
   status.textContent='Mixagem • próxima faixa entrando…';
   // Se a faixa anterior terminar enquanto o Android ainda inicializa o segundo deck,
   // promove o deck que acabou de começar, sem chamar step() e reiniciar a faixa.
   if(transition.outgoingEnded||audio.ended)tryPromoteAfterOutgoingEnded();
  }).catch(()=>{
   const outgoingEnded=Boolean(transition?.outgoingEnded||audio.ended);
   transition=null;
   transitionFailed=true;
   standby.pause();
   standby.volume=0;
   if(outgoingEnded)step(1);
  });
 }
 function promoteStandby(){
  if(!transition||!incomingHasAdvanced())return;
  const incoming=standby;
  const outgoing=audio;
  const promotedPosition=Math.max(0,Number(incoming.currentTime)||0);
  // O deck de entrada já está tocando há sete segundos. Nunca chamar play()
  // novamente nem recarregar esse elemento durante a promoção no Android WebView.
  transition=null;
  transitionFailed=false;
  audio=incoming;
  standby=outgoing;
  index=(index+1)%queue.length;
  // Pausa somente o deck antigo; mantém intacto o relógio e a reprodução do novo.
  standby.volume=0;
  standby.pause();
  audio.volume=1;
  audio.muted=isMuted;
  const song=current();
  if(song){
    audio.dataset.currentSongId=String(song.id??'');
    audio.dataset.currentSongUrl=safeAudioUrl(song.audio_url);
    pendingAudioUrl=audio.dataset.currentSongUrl;
    lastRecordedSongId=song.id;
    title.textContent=song.title||'Faixa sem título';
    artist.textContent=song.artist_name||'Artista da comunidade';
    producer.textContent=song.producer_name?'Produção: '+song.producer_name:'';
    producer.hidden=!song.producer_name;
    artTitle.textContent=song.title||'FAIXA MUSICAL';
    artArtist.textContent=(song.artist_name||'ARTISTA DA COMUNIDADE').toUpperCase();
    art.dataset.songId=song.id||'';
    if(catalogSelect&&song.id)catalogSelect.value=song.id;
    range.value=audio.duration>0?String(Math.round(audio.currentTime/audio.duration*1000)):'0';
    elapsed.textContent=formatTime(promotedPosition);
    duration.textContent=formatTime(audio.duration);
    status.textContent='Mixagem concluída • faixa '+(index+1)+' de '+queue.length;
    if(typeof onPlay==='function')onPlay(song);
    if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:song.title||'Capital do Trem',artist:song.artist_name||'Artista da comunidade',album:'Capital do Trem',artwork:[{src:'./assets/pwa-icon-512.png',sizes:'512x512',type:'image/png'}]});}catch{}}
    setNativeMetadata(song);
  }
  // A faixa recebida não é pausada, reiniciada nem submetida a outro play().
  // Apenas sincronizamos a interface e os controles de mídia com o deck já ativo.
  shell.classList.add('is-playing');
  play.textContent='Ⅱ';
  play.setAttribute('aria-label','Pausar');
  setNativeState('playing');
  if('mediaSession'in navigator){try{navigator.mediaSession.playbackState='playing'}catch{}}
  // O deck antigo só é reutilizado como standby após a troca já estar concluída.
  prepareStandby();
}
 const nativeMediaSession=Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='android';
 let nativeHandlersPromise=null,lastNativePositionAt=0;
 const nativeCall=promise=>{if(promise?.catch)promise.catch(error=>console.warn('Controles de mídia nativos indisponíveis:',error));};
 function setNativeState(state){if(nativeMediaSession)nativeCall(MediaSession.setPlaybackState({playbackState:state}));}
 function setNativeMetadata(song){if(!nativeMediaSession||!song)return;nativeCall(MediaSession.setMetadata({title:song.title||'Capital do Trem',artist:song.artist_name||'Artista da comunidade',album:'Capital do Trem',artwork:[{src:NATIVE_ARTWORK_URL,sizes:'512x512',type:'image/png'}]}));}
 function configureNativeMediaSession(){
  if(!nativeMediaSession)return Promise.resolve();
  if(nativeHandlersPromise)return nativeHandlersPromise;
  const actions=[['play',()=>playCurrent()],['pause',()=>pauseCurrent()],['stop',()=>{audio.pause();audio.currentTime=0;setNativeState('none')}],['previoustrack',()=>step(-1)],['nexttrack',()=>step(1)],['seekbackward',details=>{audio.currentTime=Math.max(0,audio.currentTime-(details?.seekOffset||10))}],['seekforward',details=>{audio.currentTime=Math.min(audio.duration||Infinity,audio.currentTime+(details?.seekOffset||10))}],['seekto',details=>{if(Number.isFinite(details?.seekTime))audio.currentTime=Math.max(0,Math.min(audio.duration||Infinity,details.seekTime))}]];
  nativeHandlersPromise=Promise.resolve(true);
  for(const [action,handler] of actions){
   try{
    const registration=MediaSession.setActionHandler({action},details=>{
     try{const result=handler(details||{});if(result?.catch)result.catch(error=>console.warn('Ação de mídia não concluída:',error));}
     catch(error){console.warn('Ação de mídia não concluída:',error);}
    });
    if(registration?.catch)registration.catch(error=>{nativeHandlersPromise=null;console.warn('Não foi possível registrar o controle nativo '+action+':',error);});
   }catch(error){nativeHandlersPromise=null;console.warn('Não foi possível registrar o controle nativo '+action+':',error);}
  }
  return nativeHandlersPromise;
}
 const current=()=>queue[index]||null;
 const PLAYER_STATE_KEY='capitaldotrem_music_player_state_v1';
 function readSavedPlayerState(){
  try{
   const saved=JSON.parse(localStorage.getItem(PLAYER_STATE_KEY)||'null');
   if(!saved||saved.version!==1||!saved.songId||Date.now()-Number(saved.updatedAt||0)>90*24*60*60*1000)return null;
   return saved;
  }catch{return null;}
 }
 function clearSavedPlayerState(){try{localStorage.removeItem(PLAYER_STATE_KEY)}catch{}}
 function persistPlayerState(force=false){
  const song=current();if(!song?.id)return;
  const now=Date.now();if(!force&&now-lastPlayerStateWriteAt<4000)return;
  const position=pendingRestorePosition>0?pendingRestorePosition:Math.max(0,Number(audio.currentTime)||0);
  const savedDuration=Number(audio.duration)>0?Number(audio.duration):pendingRestoreDuration;
  const state={version:1,songId:String(song.id),position,duration:savedDuration,queueIds:queue.map(item=>String(item.id)).filter(Boolean).slice(0,300),queueIsCatalog,index,updatedAt:now};
  try{localStorage.setItem(PLAYER_STATE_KEY,JSON.stringify(state));lastPlayerStateWriteAt=now;}catch{}
 }
 function restoreSavedPlayerState(){
  if(restoredPlayerState||!catalog.length)return;
  const saved=readSavedPlayerState();if(!saved){restoredPlayerState=true;return;}
  const song=catalog.find(item=>String(item.id)===String(saved.songId));if(!song)return;
  restoredPlayerState=true;
  const restoredQueue=Array.isArray(saved.queueIds)?saved.queueIds.map(id=>catalog.find(item=>String(item.id)===String(id))).filter(Boolean):[];
  if(restoredQueue.some(item=>String(item.id)===String(song.id))){
   queue=restoredQueue;index=restoredQueue.findIndex(item=>String(item.id)===String(song.id));queueIsCatalog=saved.queueIsCatalog!==false;
  }else if(saved.queueIsCatalog!==false){
   queue=catalog.slice();index=queue.findIndex(item=>String(item.id)===String(song.id));queueIsCatalog=true;
  }else{queue=[song];index=0;queueIsCatalog=false;}
  restoringPlayerState=true;
  try{setCurrent(song,{autoplay:false});}finally{restoringPlayerState=false;}
  pendingRestorePosition=Math.max(0,Number(saved.position)||0);
  pendingRestoreDuration=Math.max(0,Number(saved.duration)||0);
  if(pendingRestoreDuration>0){
   duration.textContent=formatTime(pendingRestoreDuration);
   elapsed.textContent=formatTime(pendingRestorePosition);
   range.value=String(Math.round(Math.min(1,pendingRestorePosition/pendingRestoreDuration)*1000));
  }
  root.classList.add('ct-player-ready');
  document.body.classList.add('ct-has-floating-player');
  status.textContent='Última música recuperada • toque em reproduzir para continuar.';
 }
 async function applyPendingRestorePosition(){
  if(pendingRestorePosition<=0)return;
  const target=pendingRestorePosition;
  if(audio.readyState<1){
   await new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(error)=>{if(settled)return;settled=true;window.clearTimeout(timer);audio.removeEventListener('loadedmetadata',ready);audio.removeEventListener('error',failed);error?reject(error):resolve();};
    const ready=()=>finish();
    const failed=()=>finish(new Error('Não foi possível recuperar a posição desta música. Confira a conexão e tente novamente.'));
    const timer=window.setTimeout(()=>finish(new Error('A música demorou para carregar. Sua posição foi preservada; tente reproduzir novamente.')),8000);
    audio.addEventListener('loadedmetadata',ready,{once:true});
    audio.addEventListener('error',failed,{once:true});
   });
  }
  if(!Number.isFinite(audio.duration)||audio.duration<=0)throw new Error('Não foi possível confirmar a duração da faixa para retomar do ponto salvo.');
  audio.currentTime=Math.min(target,Math.max(0,audio.duration-0.25));
  pendingRestorePosition=0;pendingRestoreDuration=audio.duration;
  range.value=String(Math.round(audio.currentTime/audio.duration*1000));
  elapsed.textContent=formatTime(audio.currentTime);duration.textContent=formatTime(audio.duration);
  persistPlayerState(true);
 }
 function ensureAudioSource(){const url=safeAudioUrl(pendingAudioUrl||current()?.audio_url);if(!url)return false;if(audio.dataset.loadedUrl!==url){audio.src=url;audio.dataset.loadedUrl=url;audio.load()}return true}
 async function playCurrent(){if(!current()){status.textContent='Escolha uma música no catálogo ou uma playlist.';return}pauseRequested=false;if(!ensureAudioSource()){status.textContent='O áudio desta faixa está indisponível.';return}await applyPendingRestorePosition();if(nativeMediaSession)configureNativeMediaSession();await audio.play();setNativeState('playing');if(transition&&standby.paused)await standby.play().catch(()=>{transition=null;transitionFailed=true;});}
 function pauseCurrent(){pauseRequested=true;audio.pause();standby.pause();shell.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Reproduzir');setNativeState('paused');if('mediaSession'in navigator){try{navigator.mediaSession.playbackState='paused'}catch{}}}
 function setCurrent(song,{autoplay=false}={}){
  if(!song){if(!restoringPlayerState)clearSavedPlayerState();pendingRestorePosition=0;pendingRestoreDuration=0;cancelTransition();standby.removeAttribute('src');lastRecordedSongId=null;delete audio.dataset.currentSongId;delete audio.dataset.currentSongUrl;audio.pause();pendingAudioUrl='';audio.removeAttribute('src');delete audio.dataset.loadedUrl;audio.load();title.textContent='Escolha uma música';artist.textContent='Artista da comunidade';producer.hidden=true;range.value='0';elapsed.textContent='0:00';duration.textContent='0:00';play.textContent='▶';status.textContent='Nenhuma faixa disponível nesta seleção.';return}
  const url=safeAudioUrl(song.audio_url);if(!url){status.textContent='O áudio desta faixa está indisponível.';return}
  cancelTransition();audio.volume=1;audio.muted=isMuted;standby.volume=0;
  const songId=String(song.id??'');
  // Reescolher a faixa que já está no player não deve reiniciar o áudio.
  // Se o link da mesma faixa mudou, recarregamos para usar o endereço atualizado.
  if(songId&&audio.dataset.currentSongId===songId&&audio.dataset.currentSongUrl===url){
   if(autoplay&&audio.paused)return playCurrent();
   prepareStandby();return;
  }
  if(!restoringPlayerState)restoredPlayerState=true;
  pendingRestorePosition=0;pendingRestoreDuration=0;lastRecordedSongId=null;audio.dataset.currentSongId=songId;audio.dataset.currentSongUrl=url;
  audio.pause();try{audio.currentTime=0}catch{}pendingAudioUrl=url;audio.removeAttribute('src');delete audio.dataset.loadedUrl;audio.load();title.textContent=song.title||'Faixa sem título';artist.textContent=song.artist_name||'Artista da comunidade';producer.textContent=song.producer_name?'Produção: '+song.producer_name:'';producer.hidden=!song.producer_name;
  artTitle.textContent=song.title||'FAIXA MUSICAL';artArtist.textContent=(song.artist_name||'ARTISTA DA COMUNIDADE').toUpperCase();
  if(catalogSelect&&song.id)catalogSelect.value=song.id;
  art.dataset.songId=song.id||'';const trackHue=String((String(song.id||song.title||'trem').split('').reduce((n,ch)=>n+ch.charCodeAt(0),0)*7)%360);art.style.setProperty('--art-hue',trackHue);artWrap.style.setProperty('--art-hue',trackHue);
  range.value='0';elapsed.textContent='0:00';duration.textContent='0:00';play.textContent='▶';status.textContent='Faixa '+(index+1)+' de '+queue.length+' • pronta para tocar.';
  if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:song.title||'Capital do Trem',artist:song.artist_name||'Artista da comunidade',album:'Capital do Trem',artwork:[{src:'./assets/pwa-icon-512.png',sizes:'512x512',type:'image/png'}]});}catch{}}
  setNativeMetadata(song);nativeCall(configureNativeMediaSession());
  if(!restoringPlayerState)persistPlayerState(true);
  if(autoplay)playCurrent().catch(()=>{status.textContent='Toque em reproduzir para ouvir esta faixa.'});
 }
 function setQueue(items,start=0,{autoplay=false,source='catalog'}={}){queue=(items||[]).filter(song=>safeAudioUrl(song.audio_url));queueIsCatalog=source==='catalog';index=Math.max(0,Math.min(start,queue.length-1));setCurrent(current(),{autoplay});}
 function playSong(song){const found=catalog.findIndex(item=>String(item.id)===String(song?.id));if(found>=0){const freshUrl=safeAudioUrl(song?.audio_url);if(freshUrl)catalog[found].audio_url=freshUrl;setQueue(catalog,found,{autoplay:true,source:'catalog'});return}setQueue([song],0,{autoplay:true,source:'single'});}
 function step(amount){
  if(queue.length<2&&queueIsCatalog&&catalog.length>1){
   const activeId=current()?.id??audio.dataset.currentSongId;
   queue=catalog.filter(song=>safeAudioUrl(song.audio_url));
   const activeIndex=queue.findIndex(song=>String(song.id)===String(activeId));
   index=activeIndex>=0?activeIndex:Math.max(0,Math.min(index,queue.length-1));
  }
  if(queue.length<2)return;
  cancelTransition();index=(index+amount+queue.length)%queue.length;setCurrent(current(),{autoplay:true});
 }
 play.addEventListener('click',()=>{if(audio.paused){playCurrent().then(()=>{if(transition&&standby.paused)standby.play().catch(()=>{});}).catch(error=>{status.textContent=error?.message||'Não foi possível iniciar a reprodução. Tente novamente.'})}else{pauseCurrent()}});
 previous.addEventListener('click',()=>step(-1));
 next.addEventListener('click',()=>step(1));
 mute.addEventListener('click',()=>{isMuted=!isMuted;audio.muted=isMuted;standby.muted=isMuted;mute.textContent=isMuted?'🔇':'🔊';mute.setAttribute('aria-label',isMuted?'Ativar som':'Silenciar')});
 function setFullscreen(enabled){
  root.classList.toggle('ct-player-fullscreen',enabled);
  document.body.classList.toggle('ct-player-fullscreen-open',enabled);
  fullscreen.setAttribute('aria-pressed',String(enabled));
  fullscreen.setAttribute('aria-label',enabled?'Recolher reprodutor':'Expandir reprodutor');fullscreen.title=enabled?'Recolher reprodutor e continuar navegando':'Expandir reprodutor';
  fullscreen.textContent=enabled?'⌄':'⛶';
 }
 fullscreen.addEventListener('click',()=>setFullscreen(!root.classList.contains('ct-player-fullscreen')));
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&root.classList.contains('ct-player-fullscreen'))setFullscreen(false)});
 function updateMediaPosition(){if(!Number.isFinite(audio.duration)||audio.duration<=0)return;const position=Math.min(audio.currentTime,audio.duration);if('mediaSession' in navigator){try{navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,position})}catch{}}if(nativeMediaSession&&Date.now()-lastNativePositionAt>=1000){lastNativePositionAt=Date.now();nativeCall(MediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,position}));}}
 function configureMediaSession(){if(!('mediaSession' in navigator))return;const actions=[['play',()=>playCurrent()],['pause',()=>pauseCurrent()],['previoustrack',()=>step(-1)],['nexttrack',()=>step(1)],['seekbackward',details=>{audio.currentTime=Math.max(0,audio.currentTime-(details.seekOffset||10))}],['seekforward',details=>{audio.currentTime=Math.min(audio.duration||Infinity,audio.currentTime+(details.seekOffset||10))}],['seekto',details=>{if(Number.isFinite(details.seekTime))audio.currentTime=Math.max(0,Math.min(audio.duration||Infinity,details.seekTime))}]];for(const [action,handler] of actions){try{navigator.mediaSession.setActionHandler(action,handler)}catch{}}}
 for(const deck of [audio,standby])deck.addEventListener('play',event=>{if(event.currentTarget!==audio)return;if(current()&&typeof onPlay==='function'&&lastRecordedSongId!==current().id){lastRecordedSongId=current().id;onPlay(current())}setNativeMetadata(current());nativeCall(configureNativeMediaSession());setNativeState('playing');persistPlayerState(true);shell.classList.add('is-playing');play.textContent='Ⅱ';play.setAttribute('aria-label','Pausar');status.textContent='Tocando agora';if('mediaSession' in navigator){try{navigator.mediaSession.playbackState='playing';configureMediaSession();updateMediaPosition()}catch{}}});
 for(const deck of [audio,standby])deck.addEventListener('pause',event=>{if(event.currentTarget!==audio)return;if(pauseRequested){pauseRequested=false;if(transition)standby.pause();setNativeState('paused');shell.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Reproduzir');if('mediaSession' in navigator){try{navigator.mediaSession.playbackState='paused'}catch{}}persistPlayerState(true);return;}if(transition){transition.pauseHandoff=true;status.textContent='Concluindo a Mixagem sem interromper a próxima faixa…';if(incomingHasAdvanced())promoteStandby();else standby.play().catch(()=>{status.textContent='Aguardando a próxima faixa retomar…';});return;}setNativeState('paused');shell.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Reproduzir');if('mediaSession' in navigator){try{navigator.mediaSession.playbackState='paused'}catch{}}persistPlayerState(true);});
 for(const deck of [audio,standby])deck.addEventListener('ended',event=>{if(event.currentTarget!==audio)return;if(transition&&!transitionFailed){transition.outgoingEnded=true;if(transition.armed){if(tryPromoteAfterOutgoingEnded())return;status.textContent='Aguardando a próxima faixa avançar…';return;}status.textContent='Concluindo a entrada da próxima faixa…';return;}if(transition){cancelTransition();audio.volume=1;}setNativeState('none');if('mediaSession' in navigator){try{navigator.mediaSession.playbackState='none'}catch{}}if(queue.length>1||(queueIsCatalog&&catalog.length>1)){step(1);return;}play.textContent='↻';status.textContent='Faixa finalizada.'});
 // O deck de entrada pode começar a avançar depois que a faixa anterior já terminou.
 // Escutamos os dois elementos porque eles trocam de função a cada mixagem.
 for(const deck of [audio,standby])deck.addEventListener('timeupdate',event=>{if(event.currentTarget!==standby||!transition)return;if(transition.pauseHandoff&&incomingHasAdvanced()){promoteStandby();return;}if(transition.outgoingEnded)tryPromoteAfterOutgoingEnded();});
 const refreshedSongIds=new Set();
 for(const deck of [audio,standby])deck.addEventListener('error',async event=>{
  if(event.currentTarget!==audio){transitionFailed=true;return;}
  shell.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Reproduzir');
  const song=current(),code=audio.error?.code||0;
  if(song?.id&&typeof onRefreshAudio==='function'&&!refreshedSongIds.has(song.id)){
   refreshedSongIds.add(song.id);status.textContent='Conferindo o link seguro desta música…';
   try{
    const freshUrl=safeAudioUrl(await onRefreshAudio(song));
    if(freshUrl){
     song.audio_url=freshUrl;
     const catalogSong=catalog.find(item=>item.id===song.id);if(catalogSong)catalogSong.audio_url=freshUrl;
     pendingAudioUrl=freshUrl;audio.pause();audio.removeAttribute('src');delete audio.dataset.loadedUrl;audio.load();
     status.textContent='Link atualizado. Toque em reproduzir para tentar novamente.';
     return;
    }
   }catch(refreshError){console.warn('Não foi possível renovar o link da música.',refreshError);}
  }
  status.textContent=(code===3||code===4)
   ?'O arquivo chegou, mas o Android não reconheceu a codificação deste áudio. É necessário conferir o MP3 original.'
   :code===2
    ?'A conexão foi interrompida ao carregar a música. Verifique a internet e toque em reproduzir novamente.'
    :'Não foi possível carregar esta música. Tente novamente; se persistir, confira o arquivo original.';
 });
 for(const deck of [audio,standby])deck.addEventListener('timeupdate',event=>{if(event.currentTarget!==audio)return;if(Number.isFinite(audio.duration)&&audio.duration>0){if((queue.length>1||(queueIsCatalog&&catalog.length>1))&&!transition&&audio.duration-audio.currentTime<=CROSSFADE_SECONDS)beginTransition();if(transition&&transitionFailed){cancelTransition();audio.volume=1;}if(transition?.armed){const progress=Math.min(1,Math.max(0,(audio.currentTime-transition.start)/transition.length));audio.volume=isMuted?0:1-progress;standby.volume=isMuted?0:progress;if(progress>=1&&incomingHasAdvanced()){promoteStandby();return;}}range.value=String(Math.round(audio.currentTime/audio.duration*1000));elapsed.textContent=formatTime(audio.currentTime);duration.textContent=formatTime(audio.duration);persistPlayerState();updateMediaPosition()}});
 for(const deck of [audio,standby])deck.addEventListener('loadedmetadata',event=>{if(event.currentTarget===audio){duration.textContent=formatTime(audio.duration);prepareStandby();}});
 range.addEventListener('input',()=>{if(Number.isFinite(audio.duration)&&audio.duration>0){cancelTransition();audio.volume=1;audio.currentTime=(Number(range.value)/1000)*audio.duration;pendingRestorePosition=0;pendingRestoreDuration=audio.duration;persistPlayerState(true);prepareStandby()}});
 window.addEventListener('capital:play-song',event=>{if(event.detail?.song)playSong(event.detail.song)});
 function setCatalog(items){
  const previousNext=queue.length>1?queue[(index+1)%queue.length]:null;
  const previousNextId=String(previousNext?.id??'');
  const previousNextUrl=safeAudioUrl(previousNext?.audio_url);
  catalog=(items||[]).filter(song=>safeAudioUrl(song.audio_url));
  catalogSelect.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=catalog.length?'Escolha uma música publicada…':'Nenhuma música publicada no momento';catalogSelect.append(placeholder);
  for(const song of catalog){const option=document.createElement('option');option.value=song.id;option.textContent=(song.title||'Faixa sem título')+' — '+(song.artist_name||'Capital do Trem');catalogSelect.append(option);}
  if(queueIsCatalog&&catalog.length){
   const activeSong=current();
   const activeId=String(activeSong?.id??audio.dataset.currentSongId??'');
   const activeIndex=catalog.findIndex(song=>String(song.id)===activeId);
   if(activeIndex>=0){queue=catalog.slice();index=activeIndex;}
   else if(activeSong){queue=[activeSong,...catalog.filter(song=>String(song.id)!==String(activeSong.id))];index=0;}
   else{queue=catalog.slice();index=0;}
   const nextSong=queue.length>1?queue[(index+1)%queue.length]:null;
   const nextId=String(nextSong?.id??'');
   const nextUrl=safeAudioUrl(nextSong?.audio_url);
   const standbyMatches=Boolean(nextSong)&&String(standby.dataset.songId??'')===nextId&&safeAudioUrl(standby.dataset.loadedUrl)===nextUrl;
   const catalogNextChanged=previousNextId!==nextId||previousNextUrl!==nextUrl;
   if(transition&&(catalogNextChanged||!standbyMatches)){
    cancelTransition();
    prepareStandby();
   }else if(!transition&&!standbyMatches){
    cancelTransition();
    prepareStandby();
   }
  }else if(!queue.length&&catalog.length)setQueue(catalog,0,{source:'catalog'});
  restoreSavedPlayerState();
 }
 window.addEventListener('pagehide',()=>persistPlayerState(true));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistPlayerState(true)});
 function setPlaylists(items){playlists=items||[];if(!playlistSelect)return;playlistSelect.replaceChildren();if(!playlists.length){const o=document.createElement('option');o.value='';o.textContent='Crie uma playlist na área Músicas';playlistSelect.append(o);status.textContent='Crie sua playlist na área Músicas para ouvir aqui.';return}const first=document.createElement('option');first.value='';first.textContent='Escolha sua playlist…';playlistSelect.append(first);for(const item of playlists){const o=document.createElement('option');o.value=item.id;o.textContent=item.name+' ('+(item.songs?.length||0)+' faixas)';playlistSelect.append(o)}}
 catalogSelect.addEventListener('change',()=>{const chosen=catalog.find(song=>song.id===catalogSelect.value);if(chosen){const playable=catalog;const start=playable.findIndex(song=>song.id===chosen.id);setQueue(playable,start,{autoplay:true});}});
 if(playlistSelect)playlistSelect.addEventListener('change',()=>{const selected=playlists.find(item=>item.id===playlistSelect.value);const songs=(selected?.songs||[]).map(entry=>catalog.find(song=>song.id===entry.song_id)).filter(Boolean);setQueue(songs,0,{source:'playlist'});status.textContent=songs.length?'Playlist pronta • '+songs.length+' faixas.':'Esta playlist ainda não tem faixas publicadas.'});
 return {setCatalog,setPlaylists,setQueue,playSong,getAudio:()=>audio};
}
