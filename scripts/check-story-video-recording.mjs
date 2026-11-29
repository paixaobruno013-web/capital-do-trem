import fs from 'node:fs';
import assert from 'node:assert/strict';

const composer = fs.readFileSync('home-story-composer.js', 'utf8');

assert.match(composer, /videoBitsPerSecond:\s*2500000/, 'Novas gravações devem usar limite conservador de vídeo.');
assert.match(composer, /audioBitsPerSecond:\s*128000/, 'Novas gravações devem manter áudio com bitrate definido.');
assert.match(composer, /new MediaRecorder\(recordingStream, recorderOptions\)/, 'O gravador deve tentar primeiro as opções otimizadas.');
assert.match(composer, /catch \(optionsError\)[\s\S]*?new MediaRecorder\(recordingStream, mimeType \? \{ mimeType \} : undefined\)/, 'Se o navegador rejeitar bitrate, deve voltar à gravação compatível.');
assert.match(composer, /const mimeType = \['video\/mp4;codecs=h264','video\/mp4','video\/webm;codecs=vp8','video\/webm'\]/, 'A seleção de formato deve continuar com os formatos já suportados.');
assert.match(composer, /if \(!isImage\) return file;/, 'A preparação de fotos não deve alterar vídeos da galeria.');
assert.match(composer, /if \(original\.size > maxSize\)/, 'O limite original de tamanho da mídia deve continuar ativo.');
assert.match(composer, /const blob = new Blob\(chunks, \{ type: recorder\.mimeType \|\| 'video\/webm' \}\)/, 'O tipo final deve continuar seguindo o MIME real do gravador.');

console.log('Stories vídeo: bitrate conservador, fallback de compatibilidade, MIME e preservação dos vídeos da galeria verificados.');
