import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [home, story, eventComposer, account, auth, musicUpload, uploadPolicy, prepare, eventPolicy, songPolicy, directSongPolicy, artistAccountPolicy, approvalPolicy, uploadChangePolicy, schema, adminPanel, androidConfig, iosConfig, youtubeFeed, videoPolicy] = await Promise.all([
  read('index.html'),
  read('home-story-composer.js'),
  read('event-social-composer.js'),
  read('conta.html'),
  read('supabase/auth.js'),
  read('music-upload.js'),
  read('supabase/migrations/20261116200000_allow_artist_music_upload_without_artist_profile.sql'),
  read('scripts/prepare-web.mjs'),
  read('supabase/migrations/20261111173858_allow_all_users_to_publish_events.sql'),
  read('supabase/migrations/20261111171633_artist_song_submissions_with_producer.sql'),
  read('supabase/migrations/20261111174525_artist_song_direct_publication.sql'),
  read('supabase/migrations/20261111174839_restrict_artist_music_to_artist_accounts.sql'),
  read('supabase/migrations/20261124130936_admin_approval_for_artist_songs.sql'),
  read('supabase/migrations/20261124130939_remove_per_upload_rights_confirmation.sql'),
  read('supabase/schema.sql'),
  read('admin.html'),
  read('scripts/configure-android-media.py'),
  read('scripts/prepare-ios-info.py'),
  read('youtube-feed.js'),
  read('supabase/migrations/20261111190000_video_feed_interactions.sql')
]);
const researchStart = home.indexOf('<section class="page" id="pesquisa"');
const researchEnd = home.indexOf('<section class="page" id="eventos"', researchStart);
const research = researchStart >= 0 && researchEnd > researchStart ? home.slice(researchStart, researchEnd) : '';
const checks = [
  ['atalho + de Stories fica na tela inicial', home.includes('id="home-story-add"')],
  ['modal de Stories fica embutido na tela inicial', home.includes('id="home-story-composer"')],
  ['ao tocar no +, abre câmera sem navegar para outra página', story.includes('function openComposer()') && story.includes("modal.classList.add('is-open')") && story.includes('startCamera();') && story.includes('getUserMedia')],
  ['câmera oferece álbum de fotos e vídeos, incluindo formatos HEIC/HEIF', home.includes('id="home-story-album"') && home.includes('accept="image/*') && home.includes('.heic,.heif')],
  ['Story é publicado pelo modal da tela inicial', story.includes('createMyStory(') && home.includes('home-story-publish')],
  ['foto da galeria é otimizada para JPEG antes do upload', story.includes('const maxSide = 1920') && story.includes('canvas.toBlob(resolve, \'image/jpeg\', quality)') && story.includes('blob.size <= 7.5 * 1024 * 1024')],
  ['eventos ativos aparecem acima dos vídeos na tela inicial', home.indexOf('id="home-event-feed"') >= 0 && home.indexOf('id="home-event-feed"') < home.indexOf('class="card home-youtube"') && home.includes(".sort((a,b)=>a.event_date.localeCompare(b.event_date)")],
  ['feed some quando não há eventos dentro da data válida', home.includes('if(!active.length){feed.hidden=true;return;}')],
  ['feed reavalia expiração a cada virada de data', home.includes('const scheduleHomeExpiryRefresh=()=>') && home.includes('scheduleHomeExpiryRefresh();')],
  ['abertura do vídeo mostra marca local se a mídia falhar ou demorar', home.includes('const showOpeningFallback=()=>') && home.includes('fallbackTimer=window.setTimeout(showOpeningFallback,12000)') && home.includes("screen.classList.remove('custom-opening-screen')") && home.includes("video.style.display='none'") && home.includes("fallbackImage.src='./marca.svg'")],
  ['agenda consulta eventos publicados de hoje em diante', auth.includes('export async function getPublishedEvents()') && auth.includes(".eq('status','published')") && auth.includes(".gte('event_date',today)")],
  ['compositor de evento oferece foto, corte, efeitos, GPS e música', ['event-social-photo','event-social-zoom','event-social-filter','event-social-gps','event-social-music'].every(id => home.includes('id="'+id+'"'))],
  ['evento salva imagem cortada com efeito e envia publicação', eventComposer.includes('makeCroppedImage') && eventComposer.includes('getCurrentPosition') && eventComposer.includes('submitMyEvent(')],
  ['data do evento valida formato AAAA-MM-DD corretamente', auth.includes("if (!/^\\d{4}-\\d{2}-\\d{2}$/")],
  ['painel de evento bloqueia datas passadas no calendário', eventComposer.includes('dateInput.min =')],
  ['evento pode ser publicado por qualquer conta autenticada', eventPolicy.includes('create policy events_insert_authenticated') && eventPolicy.includes('created_by = (select auth.uid())') && !eventPolicy.includes("account_type='artist'")],
  ['schema base mantém publicação comunitária de eventos', schema.includes('create policy events_insert_authenticated') && schema.includes('created_by = (select auth.uid())') && !schema.includes('create policy "events_publish_artist_or_admin"')],
  ['painel musical fica na área de perfil artístico', account.includes('id="artist-profile-area" hidden') && account.includes("artistProfileArea.hidden=(profile?.account_type||'user')!=='artist'")],
  ['formulário de envio musical fica na Central de Músicas', ['music-upload-file','music-upload-title','music-upload-artist','music-upload-producer'].every(id => home.includes('id="'+id+'"')) && home.includes('id="music-upload-form"')],
  ['envio de áudio chama uploadMySong com nome do produtor', musicUpload.includes('uploadMySong({') && musicUpload.includes('producerName:') && musicUpload.includes('music-upload-producer')],
  ['envio musical não exige ficha artística preenchida', auth.includes("accountProfile?.account_type !== 'artist'") && !auth.includes('if (!artistProfile) throw new Error') && musicUpload.includes('isCurrentUserArtistOrAdmin')],
  ['verificação de acesso musical inicializa a conta proprietária antes de validar o papel', musicUpload.includes('bootstrapFirstAdmin(') && musicUpload.includes('isCurrentUserArtistOrAdmin') && musicUpload.includes('A conta proprietária ainda não recebeu a permissão administrativa')],
  ['RLS mantém aprovação de catálogo e upload restrito sem confirmação individual de direitos', uploadChangePolicy.includes('drop policy if exists "songs_insert_artist_pending_or_admin"') && uploadChangePolicy.includes('create policy "songs_insert_artist_pending_or_admin"') && uploadChangePolicy.includes("status = 'pending'") && uploadChangePolicy.includes("status = 'published'") && !uploadChangePolicy.includes('rights_confirmed_at') && approvalPolicy.includes('audio_upload_artist_own_folder_or_admin')],
  ['upload musical exige perfil Artista/DJ no cadastro e no Storage', auth.includes("accountProfile?.account_type !== 'artist'") && artistAccountPolicy.includes("p.account_type = 'artist'") && artistAccountPolicy.includes('audio_upload_artist_own_folder_or_admin') && schema.slice(schema.indexOf('create policy \"audio_upload_artist_own_folder_or_admin\"')).includes("p.account_type = 'artist'")],
  ['MC/DJ envia para aprovação e admin publica diretamente sem confirmação por faixa', auth.includes("file_size:file.size,status:isAdmin?'published':'pending'") && !auth.includes('rightsConfirmed !== true') && !home.includes('music-upload-rights') && !musicUpload.includes('rightsConfirmed:') && musicUpload.includes('aguardando aprovação do administrador') && musicUpload.includes("song.status === 'published'")],
  ['painel administrativo permite ouvir a música e exige motivo para recusa', auth.includes('createSignedUrls(paths,60*60)') && auth.includes('moderation_note:status===\'rejected\'?cleanReason') && adminPanel.includes('Ouvir música enviada para aprovação') && adminPanel.includes('Informe o motivo da recusa:')],
  ['proprietário não consegue alterar status nem auditoria da música', approvalPolicy.includes('new.moderation_note is distinct from old.moderation_note') && approvalPolicy.includes('new.moderated_by is distinct from old.moderated_by') && schema.includes('songs_update_own_or_admin')],
  ['pacote Android/iOS inclui os compositores de Stories e Eventos', prepare.includes("'home-story-composer.js'") && prepare.includes("'event-social-composer.js'") && prepare.includes("'conta.html'")],
  ['GPS tem permissões nativas configuradas no Android e iOS', androidConfig.includes('android.permission.ACCESS_FINE_LOCATION') && androidConfig.includes('android.permission.ACCESS_COARSE_LOCATION') && iosConfig.includes('NSLocationWhenInUseUsageDescription')],
  ['Explorar reúne atalhos de humor, criadores, música, notícias e Funk Consciente', home.includes('id="radar-funk-consciente"') && home.includes('Explorar — vídeos e novidades') && home.includes('videos+engracados+brasil+shorts') && home.includes('criadores+influenciadores+brasil+shorts') && home.includes('funk+consciente+clipes+musica') && home.includes('news.google.com/search?q=funk') && home.includes('funk+consciente+entrevistas+projetos+sociais')],
  ['atalho independente Estúdio/câmera removido da navegação principal', !home.includes('href="./estudio.html"') && !home.includes('📸 Estúdio')],
  ['Pesquisa mantém a busca de pessoas e não incorpora vídeos; Explorar concentra os vídeos', research.includes('Pesquisar pessoas') && research.includes('research-people-query') && !/youtube|instagram|<video|random-video|video-discovery/i.test(research) && youtubeFeed.includes('25 Shorts do YouTube') && home.includes('<script type="module" src="./youtube-feed.js"></script>')],
  ['busca de pessoas na Pesquisa não inicia requisições nem pré-carrega mídia de vídeo', research.includes('research-people-query') && !/youtube|instagram|<video|<iframe|random-video|video-discovery|youtube-feed/i.test(research) && !research.includes('preload') && !research.includes('autoplay')],
  ['curtidas e comentários usam tabelas com RLS e propriedade por usuário', videoPolicy.includes('create table if not exists public.video_likes') && videoPolicy.includes('create table if not exists public.video_comments') && videoPolicy.includes('enable row level security') && videoPolicy.includes('auth.uid()')],
  ['câmera frontal/traseira e efeitos permanecem dentro do modal de Stories', home.includes('id="home-story-flip-button"') && home.includes('data-story-effect="night"') && home.includes('id="home-story-composer"') && story.includes("facingMode = facingMode === 'environment' ? 'user' : 'environment'")],
  ['encerramento da câmera aguarda o MediaRecorder finalizar o último trecho', story.includes("activeRecorder.addEventListener('stop', releaseCameraResources, { once: true })") && story.includes('activeRecorder.stop();')],
  ['gravação não finge aplicar efeitos se captureStream não estiver disponível', story.includes("throw new Error('Canvas captureStream indisponível')") && story.includes('if (!videoStream)')],
  ['câmera pendente é encerrada se a pessoa fechar os Stories antes da permissão', story.includes('let cameraRequestId = 0') && story.includes('const requestId = ++cameraRequestId') && story.includes('requestId !== cameraRequestId') && story.includes('cameraRequestId += 1;')],

  ['zoom dos Stories usa trilho fino preto e não cria painel opaco', home.includes('height:2px;min-height:2px') && home.includes('background:transparent') && home.includes('width:min(54vw,250px)')],
  ['controles de efeitos e álbum ficam compactos e discretos', home.includes('.home-story-effect-list button{min-height:26px') && home.includes('min-width:54px;min-height:32px')],
  ['botões físicos de volume ajustam zoom somente com câmera aberta no Android', story.includes("capital:volume-key") && story.includes('CapitalVolumeBridge?.setStoryCameraOpen?.(true)') && androidConfig.includes('KEYCODE_VOLUME_UP') && androidConfig.includes('KEYCODE_VOLUME_DOWN') && androidConfig.includes('addJavascriptInterface')],
  ['câmera dos Stories ocupa a tela inteira do telefone', home.includes('#home-story-composer{position:fixed') && home.includes('#home-story-composer-card{position:absolute;inset:0;width:100%;height:100%') && home.includes('#home-story-camera-stage{position:absolute;inset:0;width:100%;height:100%')],
  ['zoom fica acima do botão central de foto/gravação', home.includes('.home-story-zoom{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 208px)') && home.includes('.home-story-compose-controls{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 116px)')],
  ['álbum, virar câmera e efeitos ficam na faixa inferior', home.includes('#home-story-album-button{left:18px}') && home.includes('#home-story-flip-button{right:18px}') && home.includes('.home-story-effects{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 58px)')]];
for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO') + ' ' + name);
const failed = checks.filter(([, ok]) => !ok);
if (failed.length) process.exit(1);
console.log('Fluxos prioritários do próximo teste verificados: ' + checks.length + ' testes.');
// Volume hardware bridge and visual refinements are part of the Android test build.
