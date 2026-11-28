import { readFile } from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [index,sw]=await Promise.all(['index.html','sw.js'].map(read));
const music=index.match(/<section class="page" id="musicas">[\\s\\S]*?<section class="page" id="amigos">/)?.[0]||'';
const checks=[
 [!music.includes('music-section-banner')&&!music.includes('banner-speakers.webp'),'Área Músicas não exibe capa ou banner'],
 [!index.includes('id="music-cover-area"')&&!index.includes('music-cover-upload'),'Gerenciador de capa musical não aparece'],
 [index.includes('id="published-song-catalog"')&&index.includes('music-playlists-list'),'Catálogo e playlists continuam presentes'],
 [index.includes('music-upload-form')&&index.includes('my-uploaded-songs-panel'),'Envio e gerenciamento das músicas continuam presentes'],
 [sw.includes("const CACHE='capital-do-trem-v383'"),'Cache principal continua definido']
];
for(const [ok,label]of checks){console.log((ok?'OK  ':'ERRO ')+label);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(process.exitCode);
console.log(checks.length+' verificações de remoção e preservação da área Músicas concluídas.');
