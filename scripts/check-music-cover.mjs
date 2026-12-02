import { readFile } from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [index,sw]=await Promise.all(['index.html','sw.js'].map(read));
const checks=[
 [!index.includes('<section class="music-section-banner"')&&!index.includes('id="music-section-banner-image"'),'Banner de alto-falantes removido da área Músicas'],
 [index.includes('<h2>♫ AQUI A MÚSICA NÃO PARA!</h2>'),'Título textual oficial permanece visível'],
 [index.includes('id="musicas"')&&index.includes('published-song-catalog')&&index.includes('music-playlists-list'),'Catálogo e playlists continuam presentes'],
 [index.includes('music-upload-form')&&index.includes('my-uploaded-songs-panel'),'Envio e gerenciamento das músicas continuam presentes'],
 [sw.includes("'./assets/banner-speakers.webp'"),'Arte original continua disponível no cache para os demais pontos que a utilizam']
];
for(const [ok,label]of checks){console.log((ok?'OK  ':'ERRO ')+label);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(process.exitCode);
console.log(checks.length+' verificações do escopo sem capa e preservação da área Músicas concluídas.');