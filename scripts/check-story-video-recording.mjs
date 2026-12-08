import fs from 'node:fs';
import assert from 'node:assert/strict';

const composer = fs.readFileSync('home-story-composer.js', 'utf8');

assert.match(composer, /async function startCamera\(\) \{[\s\S]*?Stories aceitam somente arquivos escolhidos na galeria[\s\S]*?return false;/, 'A câmera deve ficar bloqueada nos Stories.');
assert.match(composer, /function capturePhoto\(\) \{[\s\S]*?Captura pela câmera desativada[\s\S]*?return;/, 'A captura de fotos pelo aplicativo deve ficar bloqueada.');
assert.match(composer, /async function toggleRecording\(\) \{[\s\S]*?Gravação pelo aplicativo desativada[\s\S]*?return;/, 'A gravação de vídeos pelo aplicativo deve ficar bloqueada.');
assert.match(composer, /const cameraOnlyControls = \[[\s\S]*?'home-story-record-button'[\s\S]*?cameraOnlyControls\.forEach/, 'Os controles de câmera e gravação devem permanecer ocultos.');
assert.match(composer, /const isVideo = original\.type\.startsWith\('video\/'\) \|\| videoByExtension/, 'Vídeos escolhidos na galeria devem continuar aceitos mesmo com MIME genérico.');
assert.match(composer, /auth\.prepareStoryMediaFile\(file\)/, 'A preparação de mídia da galeria deve continuar ativa.');

console.log('Stories: câmera e gravação bloqueadas; fotos e vídeos da galeria preservados.');
