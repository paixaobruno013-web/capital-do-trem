import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = await readFile('rede.js', 'utf8');
assert.ok(source.includes("const bucketId=item.bucket_id||'capital-do-trem-social'"), 'a resolução de mídias deve usar o bucket social como padrão');
assert.ok(source.includes("mediaUrls.get((m.bucket_id||'capital-do-trem-social')+':'+m.storage_path)"), 'a renderização deve consultar o mesmo bucket usado ao gerar URLs');
assert.ok(!source.includes("mediaUrls.get((m.bucket_id||'capital-do-trem-media')+':'+m.storage_path)"), 'o bucket público antigo não pode ser usado como fallback de mídia social');
assert.ok(source.includes("post_media').select('post_id,storage_path,media_type,bucket_id')"), 'a consulta deve carregar o bucket real de cada arquivo');
const rede = readFileSync(new URL('../rede.html', import.meta.url), 'utf8');
assert.ok(rede.includes("select('post_id,storage_path,media_type,bucket_id')"), 'o mural deve consultar o bucket real das mídias');
assert.ok(rede.includes('module.getCachedPublishedMediaUrls(bucket'), 'o mural deve usar URLs assinadas para buckets privados');
assert.ok(!rede.includes("from('capital-do-trem-media')"), 'o mural não pode gerar URLs do bucket legado');
console.log('Buckets de mídias do Feed, Perfil e mural verificados.');
