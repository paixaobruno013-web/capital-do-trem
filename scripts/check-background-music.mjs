import { readFile } from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [index,player,persistent,prepare,sw,rede]=await Promise.all(['index.html','capital-music-player.js','persistent-music-player.js','scripts/prepare-web.mjs','sw.js','rede.js'].map(read));
const checks=[
 [index.includes('persistent-music-player.js'),'Carrega o gerenciador do player persistente'],
 [persistent.includes("document.body.append(root)")&&persistent.includes("ROOT_ID='capital-music-player'"),'Move o player musical para fora das páginas que alternam'],
 [persistent.includes('position:fixed')&&persistent.includes('ct-player-ready'),'Mantém controles compactos visíveis nas outras áreas'],
 [persistent.includes("audio.addEventListener('play',reveal)"),'Mantém o dock disponível durante a reprodução e após pausar'],
 [player.includes('function configureMediaSession()')&&player.includes("['play',()=>playCurrent()]")&&player.includes("['nexttrack',()=>step(1)]"),'Expõe comandos de mídia do sistema'],
 [player.includes('function ensureAudioSource()')&&player.includes('function playCurrent()')&&player.includes('if(autoplay)playCurrent()')&&!/audio\.src=url;audio\.load\(\);title/.test(player),'Só solicita o arquivo musical quando a pessoa inicia a reprodução'],
 [player.includes("['seekto',details=>")&&player.includes("['seekbackward',details=>"),'Suporta busca pela tela de bloqueio quando disponível'],
 [player.includes("@capgo/capacitor-media-session")&&player.includes('MediaSession.setMetadata')&&player.includes("setNativeState('playing')"),'Publica metadados e estado no serviço nativo de mídia'],
 [player.includes('MediaSession.setActionHandler')&&player.includes("['nexttrack',()=>step(1)]"),'Recebe comandos da notificação e da tela bloqueada'],
 [index.includes('capital-music-player.bundle.js'),'Carrega o player empacotado para navegador e Capacitor'],
 [rede.includes("from './capital-music-player.bundle.js'")&&!rede.includes("from './capital-music-player.js'"),'A Rede Social usa o player empacotado e não importa dependência nativa sem bundle'],
 [prepare.includes("'persistent-music-player.js'"),'Inclui o módulo no pacote Android/PWA'],
 [sw.includes("'./persistent-music-player.js'"),'Inclui o módulo no cache offline']
];
checks.push(
 [player.includes("pauseRequested=true;audio.pause();standby.pause();shell.classList.remove('is-playing');play.textContent='▶'")&&player.includes("setNativeState('paused')"),'Notificação pausa os dois decks e atualiza o estado visual'],
 [player.includes("['play',()=>playCurrent()]")&&player.includes("['pause',()=>pauseCurrent()]")&&player.includes("['previoustrack',()=>step(-1)]")&&player.includes("['nexttrack',()=>step(1)]"),'Notificação oferece Play, pausar, voltar e pular'],
 [player.includes('NATIVE_ARTWORK_URL')&&player.includes('https://raw.githubusercontent.com/paixaobruno013-web/capital-do-trem/main/assets/pwa-icon-512.png'),'Notificação usa a arte oficial do ícone CAPITAL DO TREM em URL HTTPS acessível ao serviço Android'],
 [player.includes('nativeHandlersPromise=Promise.resolve(true)')&&player.includes('if(nativeMediaSession)configureNativeMediaSession();await audio.play();')&&!player.includes('if(nativeMediaSession)await configureNativeMediaSession()'),'Registra os comandos nativos sem bloquear o início do áudio']
);
for(const [ok,label] of checks){console.log((ok?'OK  ':'ERRO ')+label);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(process.exitCode);
console.log(checks.length+' verificações de música em segundo plano concluídas.');
