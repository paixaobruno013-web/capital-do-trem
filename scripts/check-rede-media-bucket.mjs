import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = await readFile('rede.js', 'utf8');
assert.ok(source.includes("const bucketId=item.bucket_id||'capital-do-trem-social'"), 'a resolução de mídias deve usar o bucket social como padrão');
assert.ok(source.includes("mediaUrls.get((m.bucket_id||'capital-do-trem-social')+':'+m.storage_path)"), 'a renderização deve consultar o mesmo bucket usado ao gerar URLs');
assert.ok(!source.includes("mediaUrls.get((m.bucket_id||'capital-do-trem-media')+':'+m.storage_path)"), 'o bucket público antigo não pode ser usado como fallback de mídia social');
assert.ok(source.includes("post_media').select('post_id,storage_path,media_type,bucket_id')"), 'a consulta deve carregar o bucket real de cada arquivo');
console.log('Bucket de mídias do Feed e Perfil verificado.');
