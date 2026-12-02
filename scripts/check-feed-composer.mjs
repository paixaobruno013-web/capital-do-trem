import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [html, js, sw] = await Promise.all([read('index.html'), read('home-feed.js'), read('sw.js')]);
const checks = [
  ['atalhos antigos de foto e vídeo não aparecem antes de abrir o compositor', !html.includes('data-feed-quick-media')],
  ['música, editar e cortar são controles separados', html.includes('id="home-feed-music-toggle"') && html.includes('id="home-feed-edit-toggle"') && html.includes('id="home-feed-crop-toggle"')],
  ['galeria permite seleção múltipla', /id="home-feed-media"[^>]*multiple/.test(html)],
  ['galeria limita seleção a dez fotos e um vídeo isolado', js.includes('chosen.length>10') && js.includes('hasVideo&&chosen.length>1')],
  ['seleção do seletor é copiada antes de limpar o input', js.includes('const chosen=Array.from(files||[]);clearSelectedMedia()')],
  ['prévia cria um único elemento de mídia por arquivo selecionado', js.includes("if(previewStage){previewStage.classList.toggle('home-feed-preview-gallery',chosen.length>1);chosen.forEach((file,index)=>{const url=URL.createObjectURL(file);previewUrls.push(url);const media=document.createElement(file.type.startsWith('video/')?'video':'img');media.src=url;") && !js.includes("chosen.forEach((file,index)=>{const url=URL.createObjectURL(file);previewUrls.push(url);const media=document.createElement(file.type.startsWith('video/')?'video':'img');media.src=url;media.className='home-feed-preview-media';media.dataset.mediaIndex=String(index);if(media.tagName==='VIDEO'){media.controls=true;media.playsInline=true;}else{media.alt='Prévia da foto '+(index+1);}});")],
  ['fotos são enviadas em sequência e vinculadas em ordem', js.includes('for(let index=0;index<files.length;index++)') && js.includes('sort_order:index') && js.includes('insert(mediaRows)')],
  ['JPEGs novos e maiores que 2 MB recebem otimização conservadora', js.includes('async function optimizeNewFeedJpeg') && js.includes("file?.type!=='image/jpeg'||file.size<2*1024*1024") && js.includes("canvas.toBlob(resolve,'image/jpeg',0.84)")],
  ['otimização só substitui o arquivo quando o resultado é menor', js.includes('if(!blob||blob.size>=file.size)return file;')],
  ['limite de compartilhamento no Story é verificado depois da otimização', js.indexOf('Otimizando fotos novas') < js.indexOf('Para compartilhar também no Story, o vídeo deve ter até 20 MB.')],
  ['PNG, WebP, vídeos e JPEGs pequenos continuam sem conversão', js.includes("if(file?.type!=='image/jpeg'||file.size<2*1024*1024)return file;")],

  ['falhas limpam os arquivos já enviados', js.includes('remove(uploadedPaths)')],
  ['Feed mantém publicações somente de texto visíveis', js.includes("const visiblePosts=posts.filter(post=>Boolean(String(post.content||'').trim())||(media.get(post.id)||[]).some(item=>item.url&&['image','video'].includes(item.media_type)))")],
  ['Feed mostra mídia em galeria horizontal', js.includes('home-feed-post-gallery') && html.includes('.home-feed-post-gallery{display:flex')],
  ['edição aplica brilho, contraste e cores a todas as fotos selecionadas', js.includes('const sources=selectedFiles.filter(file=>file.type.startsWith(\'image/\'))') && js.includes('editedImageFiles.push') && js.includes('ctx.filter=') && js.includes('canvas.toBlob')],
  ['corte quadrado é aplicado a todas as fotos antes de publicar', js.includes('files=await Promise.all(files.map(async file=>') && js.includes('return cropImageToSquare(file)') && js.includes('cropSelectedImage?await cropImageToSquare(sources[index]):sources[index]')],
  ['cache foi atualizado para a nova interface', Number(sw.match(/capital-do-trem-v(\d+)/)?.[1]||0)>=350]
];
for (const [name, ok] of checks) console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name);
const failed = checks.filter(([, ok]) => !ok);
if (failed.length) { console.error(failed.length + ' Feed composer check(s) failed.'); process.exit(1); }
console.log('Feed composer checks passed: ' + checks.length + '/' + checks.length + '.');
