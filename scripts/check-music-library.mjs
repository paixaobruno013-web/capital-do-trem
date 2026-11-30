import { readFile } from 'node:fs/promises';
const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const auth = await readFile(new URL('../supabase/auth.js', import.meta.url), 'utf8');
const rede = await readFile(new URL('../rede.js', import.meta.url), 'utf8');
const sql = await readFile(new URL('../supabase/migrations/20261111024251_add_personal_music_library.sql', import.meta.url), 'utf8');
const checks = [
  [index.includes('id="music-library"'), 'Painel da biblioteca musical ausente.'],
  [index.includes('id="saved-songs-list"') && index.includes('id="recent-songs-list"'), 'Listas de salvas e recentes ausentes.'],
  [index.includes("toggleSavedSong(song.id)"), 'Botão de salvar música não está ligado ao banco.'],
  [index.includes("api.recordSongPlay(song.id)"), 'Reprodução não registra histórico.'],
  [auth.includes('export async function getMyMusicLibrary') && auth.includes('export async function toggleSavedSong') && auth.includes('export async function recordSongPlay'), 'Funções da biblioteca ausentes.'],
  [auth.includes('export async function getPublishedSongs') && auth.includes(".eq('status','published')") && auth.includes('.range(from,from + pageSize - 1)'), 'Catálogo público não busca todas as músicas publicadas em páginas.'],
  [auth.includes('export async function getSongDownloadUrl') && auth.includes("createSignedUrl(song.storage_path, 60 * 60, { download: true })'), 'Download musical não gera link seguro sob demanda.'],
  [!auth.includes('downloadByPath') && !auth.includes('downloadResult') && index.includes('api.getSongDownloadUrl(song.id)') && index.includes('Preparando download…'), 'Catálogo ainda gera links de download em lote ou não solicita o link ao clicar.'],
  [rede.includes("on('postgres_changes',{event:'*',schema:'public',table:'songs'},refreshMusicCatalog)") && rede.includes("window.addEventListener('focus',refreshMusicCatalog)") && rede.includes('watchMusicCatalog();'), 'Catálogo não sincroniza novas publicações em tempo real e ao retornar ao app.'],
  [rede.includes('function setMusicFocusMode(active)') && rede.includes("setMusicFocusMode(true)") && rede.includes("setMusicFocusMode(false)") && rede.includes("musicPlayer.playSong(song)"), 'Reprodução não alterna entre o feed musical e a tela focada na faixa atual.'],
  [(await readFile(new URL('../rede.html', import.meta.url), 'utf8')).includes('id="music-catalog-back"') && (await readFile(new URL('../rede.html', import.meta.url), 'utf8')).includes('.music-focus-mode #song-list'), 'Tela de reprodução não oferece retorno ao feed nem oculta o catálogo durante a reprodução.'],
  [sql.includes('enable row level security') && sql.includes('saved_songs_select_own') && sql.includes('song_play_history_select_own'), 'Migração sem RLS e políticas de propriedade.']
];
for (const [ok, message] of checks) if (!ok) throw new Error(message);
console.log('Biblioteca musical: painel, salvar, histórico sincronizado e políticas RLS conferidos.');
