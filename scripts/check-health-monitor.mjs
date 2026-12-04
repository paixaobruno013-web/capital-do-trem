import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const update = await readFile('update.js', 'utf8');
const diagnostic = await readFile('diagnostico.html', 'utf8');
const auth = await readFile('supabase/auth.js', 'utf8');

assert.match(auth, /reconnectAfterMs:\s*\(tries\)\s*=>/, 'Realtime deve usar retentativa adaptativa');
assert.match(auth, /\[10000, 30000, 60000, 900000\]/, 'falhas persistentes devem espaçar as reconexões até 15 minutos');
assert.match(auth, /const QUOTA_BLOCK_KEY = 'capitaldotrem_supabase_quota_blocked_until_v1'/);
assert.match(auth, /let quotaBlockedUntil = readQuotaBlockedUntil\(\)/);
assert.match(auth, /localStorage\.setItem\(QUOTA_BLOCK_KEY, String\(quotaBlockedUntil\)\)/);
assert.match(auth, /quotaBlockedUntil > Date\.now\(\)/, 'o circuito deve interromper chamadas do SDK durante a cota bloqueada');
assert.match(auth, /response\.status === 402/);
assert.doesNotMatch(auth, /localStorage\.removeItem\(QUOTA_BLOCK_KEY\)/, 'uma chamada bem-sucedida isolada do SDK não pode liberar o bloqueio global de quota');
assert.match(auth, /quotaBlockedUntil = Date\.now\(\) \+ QUOTA_COOLDOWN_MS/);
assert.match(auth, /status: 402/, 'o circuito deve devolver erro compatível sem repetir a chamada de rede');
assert.match(update, /window\.CapitalDoTremHealth\s*=/, 'API de saúde deve estar exposta');
assert.match(update, /unhandledrejection/, 'promises rejeitadas devem ser detectadas');
assert.match(update, /addEventListener\('error'/, 'erros de execução e recursos devem ser detectados');
assert.match(update, /MAX_ITEMS\s*=\s*30/, 'histórico deve ter limite de tamanho');
assert.match(update, /localStorage\.setItem\(STORAGE_KEY/, 'eventos devem persistir localmente');
assert.match(update, /safeFileName/, 'caminhos devem ser reduzidos ao nome do arquivo');
assert.match(diagnostic, /Histórico de falhas deste aparelho/, 'diagnóstico deve exibir histórico local');
assert.match(diagnostic, /isCurrentUserAdmin/, 'painel técnico deve validar o papel administrativo no servidor antes de exibir dados');
assert.match(diagnostic, /admin-gate-pending/, 'conteúdo técnico deve permanecer oculto durante a validação de acesso');
assert.match(diagnostic, /window\.location\.replace\('\.\/'\)/, 'acesso não autorizado deve retornar ao aplicativo');
assert.match(diagnostic, /Exportar relatório/, 'diagnóstico deve permitir exportar relatório');
assert.match(diagnostic, /clearIncidents/, 'diagnóstico deve permitir limpar histórico');
assert.match(update, /item\.kind==='javascript'\|\|item\.kind==='promise'/, 'tarefas longas e falhas de recursos não devem disparar falso alerta de instabilidade');
assert.match(update, /duplicate\|\|recoveryShown/, 'erros repetidos em sequência devem ser deduplicados no alerta');
assert.match(update, /const delay=backendRestricted\?900000:\(connectionDebounceTimer\|\|confirmedOffline\)\?5000:\(lowPowerMode\(\)\?45000:10000\)/, 'monitor deve verificar a conexão com frequência sem sacrificar a economia de bateria');
assert.match(update, /new URL\('\.\/connection-check\.txt',location\.href\)/, 'monitor deve usar endpoint leve e dedicado para verificar a internet');
assert.match(update, /const nativeProbe=Boolean\(window\.Capacitor\?\.isNativePlatform\?\.\(\)\)/, 'o monitor deve identificar o aplicativo Android nativo');
assert.match(update, /new URL\('https:\/\/connectivitycheck\.gstatic\.com\/generate_204'\)/, 'o Android deve testar um host externo, não os arquivos locais do APK');
assert.match(update, /mode:nativeProbe\?'no-cors':'same-origin'/, 'a sondagem deve usar no-cors no Android e same-origin na PWA');
assert.match(update, /response\.type!=='opaque'/, 'o Android deve validar que a sondagem externa foi alcançada');
assert.match(update, /if\(!response\.ok\)throw new Error\('Endpoint de conexão indisponível: HTTP '\+response\.status\)/, 'respostas HTTP de erro não podem confirmar internet ativa');
assert.match(update, /probeBody\.trim\(\)!=='ok'/, 'monitor deve validar o conteúdo do endpoint dedicado');
assert.doesNotMatch(update, /fetch\('https:\/\/zmjxkfjzrbbxyvgkwirv\.supabase\.co\/auth\/v1\/health/, 'o alerta de internet não deve confundir indisponibilidade do Supabase com falta de rede');
assert.match(update, /if\(document\.hidden\)return/, 'sondagens devem ser pausadas quando o app está em segundo plano');
assert.match(update, /battery\.addEventListener\('levelchange'/, 'mudanças no nível da bateria devem recalibrar o monitor');
assert.match(update, /battery\.addEventListener\('chargingchange'/, 'estado de carregamento deve recalibrar o monitor');
assert.match(update, /else resumeConnectionMonitor\(\)/, 'retorno ao primeiro plano deve verificar a conexão imediatamente');
assert.match(update, /window\.addEventListener\('offline',showOffline\)/, 'evento offline do aparelho deve iniciar a confirmação automática de 13 segundos');
assert.match(update, /connectionDebounceTimer=window\.setTimeout\(\(\)=>\{[\s\S]*?\},13000\)/, 'alerta offline só dispara após 13 segundos contínuos sem internet');
assert.match(update, /window\.addEventListener\('online',\(\)=>window\.setTimeout\(resumeConnectionMonitor,300\)\)/, 'evento online deve confirmar a conexão assim que a rede voltar');
assert.doesNotMatch(await readFile('index.html', 'utf8'), /updateConnectionStatus|connectionStatus\.textContent/, 'a página inicial não pode manter um segundo alerta baseado apenas em navigator.onLine');
assert.match(update, /connectivitycheck\.gstatic\.com\/generate_204/, 'o Android deve usar o endpoint público de verificação de conectividade');

console.log('Monitoramento local de falhas e painel de diagnóstico verificados.');

assert.match(update, /if\(!alertBox\.isConnected&&document\.body\)document\.body\.append\(alertBox\)/, 'alerta de internet restabelecida deve ser anexado ao DOM antes de ser exibido');
assert.match(update, /const addTrainAlert=\(\)=>\{[\s\S]*?resumeConnectionMonitor\(\);[\s\S]*?\};/, 'a tela deve confirmar o estado da rede assim que o alerta estiver pronto');

assert.match(update, /consecutiveProbeFailures<2/, 'uma falha isolada na abertura não pode disparar falso alerta offline');
assert.match(update, /if\(!navigator\.onLine\|\|consecutiveProbeFailures>=2\|\|document\.documentElement\.classList\.contains\('app-offline'\)\)/, 'a perda de internet deve ser confirmada por evento nativo ou duas sondagens falhas');
assert.match(update, /const wasOffline=confirmedOffline\|\|document\.documentElement\.classList\.contains\('app-offline'\)\|\|lastProbeOnline===false/, 'a confirmação offline precisa permanecer reconhecida no retorno da conexão');
