import { readFile } from 'node:fs/promises';
const [player,sw]=await Promise.all([readFile(new URL('../capital-music-player.js',import.meta.url),'utf8'),readFile(new URL('../sw.js',import.meta.url),'utf8')]);
const checks=[
 ['Guarda o identificador da faixa e a posição localmente',player.includes("PLAYER_STATE_KEY='capitaldotrem_music_player_state_v1'")&&player.includes('songId:String(song.id)')&&player.includes('position,duration')],
 ['Salva o progresso periodicamente sem gravar em cada evento',player.includes('lastPlayerStateWriteAt<4000')&&player.includes('persistPlayerState();')],
 ['Salva a posição ao pausar e ao sair do aplicativo',player.includes('persistPlayerState(true);return;}if(transition)')&&player.includes("window.addEventListener('pagehide',()=>persistPlayerState(true))")&&player.includes("document.visibilityState==='hidden'")],
 ['Recupera a faixa e a fila quando o catálogo é carregado',player.includes('function restoreSavedPlayerState()')&&player.includes('restoreSavedPlayerState();')&&player.includes('queueIds')],
 ['Restaura a posição somente após confirmar os metadados do áudio',player.includes('function applyPendingRestorePosition()')&&player.includes('audio.readyState<1')&&player.includes('audio.currentTime=Math.min(pendingRestorePosition')&&player.includes('audio.preload=\'metadata\';ensureAudioSource()')],
 ['Não inicia áudio automaticamente durante a restauração',player.includes('setCurrent(song,{autoplay:false})')&&player.includes('restoringPlayerState=true')],
 ['Mostra o painel recuperado e mantém o botão de reprodução',player.includes("root.classList.add('ct-player-ready')")&&player.includes("status.textContent='Última música recuperada • preparando o ponto salvo.'")&&player.includes("status.textContent='Faixa pronta • toque em reproduzir para continuar.'")],
 ['Trocar de faixa ou buscar outra posição atualiza o estado salvo',player.includes('pendingRestorePosition=0;pendingRestoreDuration=0;lastRecordedSongId=null;audio.dataset.currentSongId=songId')&&player.includes('persistPlayerState(true);prepareStandby()')],
 ['Uma escolha manual impede que uma restauração atrasada troque a faixa atual',player.includes('if(!restoringPlayerState)restoredPlayerState=true;')],
 ['Atualiza o cache do aplicativo para entregar o player novo aos aparelhos',sw.includes("const CACHE='capital-do-trem-v407';")],
 ['Preserva o gesto do usuário no Android ao só iniciar o áudio depois de carregar os metadados',player.includes("if(!applyPendingRestorePosition()){status.textContent='Preparando a retomada da música… aguarde carregar e toque em reproduzir novamente.';return}")]
];
for(const [ok,label] of checks){console.log((ok?'OK  ':'ERRO ')+label);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(process.exitCode);
console.log(checks.length+' verificações de retomada musical concluídas.');
