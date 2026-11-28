import { readFile } from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [index,sw]=await Promise.all(['index.html','sw.js'].map(read));
const checks=[
 [index.includes('<section class="music-section-banner"')&&index.includes('src="./assets/banner-speakers.webp"'),'Capa original dos alto-falantes aparece diretamente na área Músicas'],
 [index.includes('AQUI A MÚSICA NÃO PARA! — alto-falantes do Capital do Trem')&&index.includes('fetchpriority="high"'),'Imagem tem texto alternativo e prioridade de carregamento'],
 [index.includes('.music-section-banner img')&&index.includes('max-height:230px')&&index.includes('object-fit:contain'),'Capa preserva a imagem inteira, sem corte, com altura controlada'],
 [sw.includes("const CACHE='capital-do-trem-v385'")&&sw.includes("'./assets/banner-speakers.webp'"),'Capa é incluída no cache principal do aplicativo'],
 [index.includes('id="musicas"')&&index.includes('published-song-catalog')&&index.includes('music-playlists-list'),'Catálogo e playlists continuam presentes'],
 [index.includes('music-upload-form')&&index.includes('my-uploaded-songs-panel'),'Envio e gerenciamento das músicas continuam presentes']
];
for(const [ok,label]of checks){console.log((ok?'OK  ':'ERRO ')+label);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(process.exitCode);
console.log(checks.length+' verificações da capa e preservação da área Músicas concluídas.');