import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [home, story, eventComposer, account, auth, musicUpload, uploadPolicy, prepare, eventPolicy, songPolicy, directSongPolicy, artistAccountPolicy, approvalPolicy, uploadChangePolicy, pauseUploadPolicy, schema, adminPanel, androidConfig, iosConfig, videoPolicy] = await Promise.all([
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
  read('supabase/migrations/20261204150000_pause_artist_music_uploads_for_presentation.sql'),
  read('supabase/schema.sql'),
  read('admin.html'),
  read('scripts/configure-android-media.py'),
  read('scripts/prepare-ios-info.py'),
  read('supabase/migrations/20261111190000_video_feed_interactions.sql')
]);
const checks = [
  ['atalho + de Stories fica na tela inicial', home.includes('id="home-story-add"')],
  ['modal de Stories fica embutido na tela inicial', home.includes('id="home-story-composer"')],
  ['ao tocar no +, abre compositor sem solicitar câmera e prioriza a galeria', story.includes('function openComposer()') && story.includes("modal.classList.add('is-open')") && !story.slice(story.indexOf('function openComposer()'), story.indexOf('function closeComposer()')).includes('startCamera();') && story.includes("'home-story-photo-button'") && story.includes('Escolher da galeria')],
  ['câmera oferece álbum de fotos e vídeos, incluindo formatos HEIC/HEIF', home.includes('id="home-story-album"') && home.includes('accept="image/*') && home.includes('.heic,.heif')],
  ['Story é publicado pelo modal da tela inicial', story.includes('createMyStory(') && home.includes('home-story-publish')],
  ['foto da galeria é otimizada para JPEG antes do upload', story.includes('const maxSide = 1920') && story.includes('canvas.toBlob(resolve, \'image/jpeg\', quality)') && story.includes('blob.size <= 7.5 * 1024 * 1024')],
  ['feed de eventos foi removido da tela inicial', !home.includes('id="home-event-feed"') && !home.includes('renderHomeEventFeed')],
  ['interface não agenda consultas periódicas de eventos', !home.includes('scheduleHomeExpiryRefresh') && !home.includes('capital:events-updated')],
  ['feed de eventos não mantém temporizadores de expiração', !home.includes('scheduleHomeExpiryRefresh') && !home.includes('id="home-event-feed"')],
  ['abertura do vídeo mostra marca local se a mídia falhar ou demorar', home.includes('const showOpeningFallback=()=>') && home.includes('fallbackTimer=window.setTimeout(showOpeningFallback,12000)') && home.includes("screen.classList.remove('custom-opening-screen')") && home.includes("video.style.display='none'") && home.includes("fallbackImage.src='./marca.svg'")],
  ['função histórica de leitura de eventos permanece no banco, sem chamada pela interface', auth.includes('export async function getPublishedEvents()') && !home.includes('getPublishedEvents()')],
  ['compositor de Eventos não está presente na interface', !home.includes('id="event-social-composer"') && !home.includes('event-social-photo') && !home.includes('./event-social-composer.js')],
  ['código legado de Eventos não é carregado pela interface', !home.includes('submitMyEvent(') && eventComposer.includes('submitMyEvent(')],
  ['data do evento valida formato AAAA-MM-DD corretamente', auth.includes("if (!/^\\d{4}-\\d{2}-\\d{2}$/")],
  ['compositor de Eventos não entra no pacote web/Android', !prepare.includes("'event-social-composer.js'")],
  ['evento pode ser publicado por qualquer conta autenticada', eventPolicy.includes('create policy events_insert_authenticated') && eventPolicy.includes('created_by = (select auth.uid())') && !eventPolicy.includes("account_type='artist'")],
  ['schema base mantém publicação comunitária de eventos', schema.includes('create policy events_insert_authenticated') && schema.includes('created_by = (select auth.uid())') && !schema.includes('create policy "events_publish_artist_or_admin"')],
  ['painel musical fica na área de perfil artístico', account.includes('id="artist-profile-area" hidden') && account.includes("artistProfileArea.hidden=(profile?.account_type||'user')!=='artist'")],
  ['formulário de envio musical fica na Central de Músicas', ['music-upload-file','music-upload-title','music-upload-artist','music-upload-producer'].every(id => home.includes('id="'+id+'"')) && home.includes('id="music-upload-form"')],
  ['envio de áudio chama uploadMySong com nome do produtor', musicUpload.includes('uploadMySong({') && musicUpload.includes('producerName:') && musicUpload.includes('music-upload-producer')],
  ['envio musical fica pausado para MCs/DJs e preserva o catálogo', auth.includes('export async function uploadMySong(') && auth.includes('const isAdmin = await isCurrentUserAdmin();') && auth.includes('Envios de músicas por MCs e DJs estão temporariamente pausados') && musicUpload.includes('isCurrentUserAdmin') && musicUpload.includes('bootstrapFirstAdmin')],
  ['verificação de acesso musical confirma o administrador proprietário antes de liberar o painel', musicUpload.includes('bootstrapFirstAdmin()') && musicUpload.includes('isCurrentUserAdmin()') && musicUpload.indexOf('bootstrapFirstAdmin()') < musicUpload.indexOf('isCurrentUserAdmin()') && musicUpload.includes('A conta proprietária ainda não recebeu a permissão administrativa') && auth.includes("user.email || '').toLowerCase() !== 'capitaldotrem07@gmail.com'")],
  ['RLS mantém aprovação de catálogo e upload restrito sem confirmação individual de direitos', uploadChangePolicy.includes('drop policy if exists "songs_insert_artist_pending_or_admin"') && uploadChangePolicy.includes('create policy "songs_insert_artist_pending_or_admin"') && uploadChangePolicy.includes("status = 'pending'") && uploadChangePolicy.includes("status = 'published'") && !uploadChangePolicy.includes('rights_confirmed_at') && approvalPolicy.includes('audio_upload_artist_own_folder_or_admin')],
  ['RLS pausa upload musical para MCs/DJs e mantém envio exclusivo do administrador', pauseUploadPolicy.includes('drop policy if exists "require_registered_user" on public.songs') && pauseUploadPolicy.includes('create policy "songs_insert_admin_only"') && pauseUploadPolicy.includes('create policy "audio_upload_admin_only"') && pauseUploadPolicy.includes('(select private.is_admin())') && !pauseUploadPolicy.includes("p.account_type = 'artist'")],
  ['MC/DJ envia para aprovação e admin publica diretamente sem confirmação por faixa', auth.includes("file_size:file.size,status:isAdmin?'published':'pending'") && !auth.includes('rightsConfirmed !== true') && !home.includes('music-upload-rights') && !musicUpload.includes('rightsConfirmed:') && musicUpload.includes('aguardando aprovação do administrador') && musicUpload.includes("song.status === 'published'")],
  ['painel administrativo permite ouvir a música e exige motivo para recusa', auth.includes('createSignedUrls(paths,60*60)') && auth.includes('moderation_note:status===\'rejected\'?cleanReason') && adminPanel.includes('Ouvir música enviada para aprovação') && adminPanel.includes('Informe o motivo da recusa:')],
  ['proprietário não consegue alterar status nem auditoria da música', approvalPolicy.includes('new.moderation_note is distinct from old.moderation_note') && approvalPolicy.includes('new.moderated_by is distinct from old.moderated_by') && schema.includes('songs_update_own_or_admin')],
  ['pacote Android/iOS inclui Stories sem carregar Eventos', prepare.includes("'home-story-composer.js'") && !prepare.includes("'event-social-composer.js'") && prepare.includes("'conta.html'")],
  ['GPS tem permissões nativas configuradas no Android e iOS', androidConfig.includes('android.permission.ACCESS_FINE_LOCATION') && androidConfig.includes('android.permission.ACCESS_COARSE_LOCATION') && iosConfig.includes('NSLocationWhenInUseUsageDescription')],
  ['Pesquisa de pessoas restaurada sob demanda, sem reativar vídeos externos; vídeos do Feed permanecem', home.includes('id="pesquisa"') && home.includes('data-page="pesquisa"') && home.includes('id="research-people-query"') && home.includes('research-go-music') && home.includes('navButton.addEventListener(\'click\',loadProfiles)') && !home.includes('id="radar-funk-consciente"') && !home.includes('id="explore-video-library"') && !home.includes('./youtube-feed.js') && home.includes('class="card home-youtube"') && home.includes('id="youtube-feed-status"')],
  ['atalho independente Estúdio/câmera removido da navegação principal', !home.includes('href="./estudio.html"') && !home.includes('📸 Estúdio')],

  ['curtidas e comentários usam tabelas com RLS e propriedade por usuário', videoPolicy.includes('create table if not exists public.video_likes') && videoPolicy.includes('create table if not exists public.video_comments') && videoPolicy.includes('enable row level security') && videoPolicy.includes('auth.uid()')],
  ['câmera frontal/traseira e efeitos permanecem dentro do modal de Stories', home.includes('id="home-story-flip-button"') && home.includes('data-story-effect="night"') && home.includes('id="home-story-composer"') && story.includes("facingMode = facingMode === 'environment' ? 'user' : 'environment'")],
  ['encerramento da câmera aguarda o MediaRecorder finalizar o último trecho', story.includes("activeRecorder.addEventListener('stop', releaseCameraResources, { once: true })") && story.includes('activeRecorder.stop();')],
  ['gravação não finge aplicar efeitos se captureStream não estiver disponível', story.includes("throw new Error('Canvas captureStream indisponível')") && story.includes('if (!videoStream)')],
  ['câmera pendente é encerrada se a pessoa fechar os Stories antes da permissão', story.includes('let cameraRequestId = 0') && story.includes('const requestId = ++cameraRequestId') && story.includes('requestId !== cameraRequestId') && story.includes('cameraRequestId += 1;')],

  ['zoom dos Stories usa trilho fino preto e não cria painel opaco', home.includes('height:2px;min-height:2px') && home.includes('background:transparent') && home.includes('width:min(54vw,250px)')],
  ['controles de efeitos e álbum ficam compactos e discretos', home.includes('.home-story-effect-list button{min-height:26px') && home.includes('min-width:54px;min-height:32px')],
  ['Stories somente pela galeria não ativa controles físicos de câmera ou zoom', !story.slice(story.indexOf('function openComposer()'), story.indexOf('function closeComposer()')).includes('setStoryCameraOpen?.(true)') && !story.slice(story.indexOf('function openComposer()'), story.indexOf('function closeComposer()')).includes('startCamera();')],
  ['câmera dos Stories ocupa a tela inteira do telefone', home.includes('#home-story-composer{position:fixed') && home.includes('#home-story-composer-card{position:absolute;inset:0;width:100%;height:100%') && home.includes('#home-story-camera-stage{position:absolute;inset:0;width:100%;height:100%')],
  ['zoom fica acima do botão central de foto/gravação', home.includes('.home-story-zoom{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 208px)') && home.includes('.home-story-compose-controls{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 116px)')],
  ['álbum, virar câmera e efeitos ficam na faixa inferior', home.includes('#home-story-album-button{left:18px}') && home.includes('#home-story-flip-button{right:18px}') && home.includes('.home-story-effects{position:absolute') && home.includes('bottom:calc(env(safe-area-inset-bottom,0px) + 58px)')]];
for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'ERRO') + ' ' + name);
const failed = checks.filter(([, ok]) => !ok);
if (failed.length) process.exit(1);
console.log('Fluxos prioritários do próximo teste verificados: ' + checks.length + ' testes.');
// Volume hardware bridge and visual refinements are part of the Android test build.
