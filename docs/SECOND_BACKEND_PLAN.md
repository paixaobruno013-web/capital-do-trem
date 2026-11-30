# Segunda infraestrutura do CAPITAL DO TREM — plano paralelo

## Objetivo e regra de segurança

Preparar uma segunda infraestrutura sem desligar, substituir ou modificar o Supabase de produção. O Supabase continua sendo a fonte oficial de dados até que uma migração futura seja explicitamente aprovada e validada.

**Esta etapa é somente de preparação.** Não cria contas externas, não envia dados de usuários, não copia mídias, não altera o app em produção e não contém chaves ou credenciais.

## Decisão técnica inicial

Adotar uma arquitetura em duas camadas para reduzir o risco de repetir o problema de egress:

1. **Cloudflare R2** como destino candidato para novos arquivos de mídia e, depois, cópias verificadas dos arquivos existentes. O R2 oferece 10 GB-mês de armazenamento Standard, 1 milhão de operações Class A e 10 milhões Class B no nível gratuito, sem cobrança de egress. O limite de armazenamento e operações continua existindo.
2. **Appwrite Cloud Free** como backend alternativo de homologação para autenticação, banco e realtime. A cota publicada inclui 5 GB de bandwidth e 2 GB de storage; o plano também limita leituras/escritas do banco. Portanto, Appwrite não deve receber a entrega de músicas e vídeos pesados: esses arquivos devem ficar no R2. Ao atingir limites gratuitos, recursos podem ser bloqueados até o próximo ciclo ou upgrade.
3. **Supabase** permanece ativo e principal. Nenhuma tela do app muda de provedor nesta fase.

Fontes oficiais consultadas:
- Appwrite Free: https://appwrite.io/docs/advanced/billing/free
- Appwrite pricing: https://appwrite.io/pricing
- Appwrite database reads/writes: https://appwrite.io/docs/advanced/billing/database-reads-and-writes
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/

## Inventário confirmado no repositório e no Supabase

O cliente atual está concentrado em `supabase/auth.js`, que usa `@supabase/supabase-js` via CDN. A configuração pública está em `supabase-config.js`. O build Capacitor copia `supabase/auth.js` para o pacote web. Há funções Edge para recursos privilegiados, como exclusão de conta, galeria privada, chamadas, lives e assistente.

A inspeção somente leitura do projeto de produção identificou 45 tabelas públicas, todas com RLS habilitada. Exemplos de áreas e tabelas:
- Identidade/perfis: `profiles`, `admin_users`, `user_presence`, `profile_follows`.
- Conteúdo: `posts`, `post_media`, `post_likes`, `post_comments`, `post_mentions`, `user_stories`, `admin_stories`.
- Música: `songs`, `song_likes`, `song_comments`, `playlists`, `playlist_songs`, `saved_songs`, `song_play_history`.
- Comunicação: `chat_messages`, `private_conversations`, `private_messages`, `chat_group_members`, `discussion_topics` e tabelas auxiliares.
- Operação: `events`, `artists`, `site_settings`, `app_installations`, `live_broadcasts` e tabelas de chamadas.

A amostra de contagens retornada pelo painel inclui 64 músicas, 6 publicações, 5 perfis, 3 Stories de usuários, 118 instalações e 71 registros de reprodução. Contagens podem mudar e não são um backup.

## Dependências adicionais confirmadas

A inspeção do módulo `supabase/auth.js` confirmou que ele centraliza cadastro, login por senha, OAuth Google, recuperação de senha, sessão, perfis, upload de mídia, perfil de artista, eventos, moderação e presença. Outros módulos do aplicativo também fazem chamadas diretas ao cliente Supabase; portanto, trocar somente esse módulo não seria suficiente.

O projeto de produção possui atualmente 7 Edge Functions ativas:
- `lives-api`
- `youtube-channel-feed`
- `lives-webhook`
- `expire-private-gallery`
- `delete-account`
- `calls-api`
- `capital-do-trem-pwa-icon`

Cada função precisa ser classificada como manter no Supabase temporariamente, reimplementar no destino ou substituir por outro serviço. Em especial, funções de chamadas/lives, exclusão de conta e expiração de galeria exigem revisão de segurança antes de qualquer mudança.

Foi adicionado o comando local `npm run audit:backend`, que faz uma varredura estática de referências a Auth, Database, RPC, Storage, Realtime e Edge Functions nos arquivos de código. Ele informa arquivos e contagens sem imprimir linhas de código ou possíveis segredos. O resultado é um inventário inicial, não uma prova de cobertura completa.

## Bloqueios técnicos que precisam ser resolvidos antes de qualquer cópia real

### 1. Identidade e senhas

Não presumir que IDs de usuário e senhas serão transferidos automaticamente. A migração de contas exige confirmar se os hashes de senha podem ser exportados com segurança e importados pelo provedor de destino. Se isso não for possível, preparar um fluxo de ativação/recuperação de conta para os usuários. Nunca pedir senhas pelo chat nem armazená-las em texto puro.

### 2. Autorização

O app depende de RLS e de funções SQL/Edge. Appwrite usa modelo de permissões próprio; não há conversão automática e segura das políticas Postgres. Cada regra deve ser traduzida e testada por operação e por papel (anônimo, usuário, artista, administrador, participante de conversa e proprietário de mídia). Nunca confiar em papel administrativo enviado pelo navegador.

### 3. Banco relacional

O esquema atual tem chaves estrangeiras, índices, triggers, funções SQL, views e políticas. O destino precisa preservar integridade referencial, IDs, timestamps, estados e regras de exclusão. Fazer uma matriz tabela-a-tabela antes de escrever dados.

### 4. Mídias

Não mover nem apagar originais. A cópia para R2 deve ser incremental, manter caminho/identificador de origem, MIME type, tamanho, visibilidade e metadados de privacidade. Verificar cada objeto por tamanho e hash antes de marcar como replicado. Arquivos privados devem continuar privados, com URLs assinadas de curta duração ou acesso mediado por Worker. Não tornar buckets privados públicos para facilitar a migração.

### 5. Consistência durante coexistência

Não habilitar escrita dupla no app ainda. Sem mecanismo de outbox/idempotência e reconciliação, dual-write pode criar divergências e perda de dados. Primeiro construir destino, importar cópia de teste e validar leituras. O Supabase continua recebendo todas as escritas de produção nesta fase.

## Etapas e critérios de aceite

- [ ] Criar projeto Appwrite Free e conta Cloudflare pelo proprietário; confirmar que os painéis exibem plano/cotas gratuitas e sem upgrade.
- [ ] Criar bucket R2 privado e credenciais de escopo mínimo; guardar segredos somente nos painéis/Actions secrets, nunca no código ou chat.
- [ ] Criar projeto Appwrite de homologação com collections/tables, índices e permissões mínimas.
- [ ] Construir adaptadores isolados e configuração de ambiente; manter Supabase como provedor padrão por omissão.
- [ ] Criar exportação somente de leitura e mascarada para dados de teste; não exportar tokens, senhas ou segredos.
- [ ] Replicar um conjunto pequeno de mídias não sensíveis e validar hashes, URLs, cache e privacidade.
- [ ] Testar cadastro/login de teste, perfil, publicação, Story, música, playlist, chat e realtime.
- [ ] Executar testes de autorização negativos (usuário A não acessa dados privados de B; não administrador não executa ações administrativas).
- [ ] Só depois planejar uma cópia completa, com backup verificável e plano de reversão.
- [ ] A troca de provedor ou dual-write em produção exige aprovação explícita separada.

## Limitações conhecidas

- Appwrite Free não é ilimitado: 5 GB de bandwidth, 2 GB de storage e cotas de banco/realtime. Usar R2 para entrega de mídia evita consumir a banda do Appwrite com arquivos grandes, mas chamadas de API/realtime ainda consomem a cota.
- R2 Free tem 10 GB-mês e cotas de operações; acima delas pode haver cobrança. Não ativar recursos pagos nem permitir upgrade automático sem aprovação do proprietário.
- O plano gratuito não é garantia de disponibilidade de produção. Monitorar uso e preparar limites/alertas.
- Não há failover automático nesta fase. Um segundo backend só será uma alternativa real após homologação completa e operação testada.

## Estado atual desta branch

- Branch: `infra/appwrite-r2-parallel`
- Supabase de produção: preservado e não alterado por este trabalho.
- Appwrite/R2: ainda não provisionados; aguardam criação/conexão das contas pelo proprietário.
- Aplicativo de produção: continua usando Supabase.


## Trilhos de entrega: Android APK e iPhone Safari/PWA

As duas experiências serão validadas separadamente, mantendo o backend alternativo isolado até a homologação.

### Android APK
- Compilar com Capacitor/Android SDK em CI e validar instalação/abertura em aparelho real antes de chamar qualquer pacote de definitivo.
- Gerar APK assinado somente com keystore e senha guardadas em GitHub Actions Secrets; nunca gravar credenciais no repositório ou em logs.
- Validar assinatura, package id, versão, permissões, abertura a frio, retomada após câmera/seletor de arquivos, reprodução de áudio e atualização/rollback.
- Não distribuir pacote de teste como versão final. A chave de assinatura deve ser preservada com backup seguro pelo proprietário; sem ela, atualizações futuras podem não instalar sobre a versão já distribuída.

### iPhone Safari/PWA
- A trilha de iPhone é a PWA aberta no Safari e adicionada à Tela de Início; isso não é um APK nem um aplicativo iOS nativo assinado.
- Validar manifesto, ícone Apple touch, safe areas, instalação, login, navegação, cache/offline e retorno de rede no Safari real em iPhone.
- O service worker não pode armazenar respostas autenticadas, URLs com tokens ou respostas marcadas como private/no-store/no-cache.
- Recursos exclusivos do Capacitor devem permanecer desativados no Safari. A atualização da PWA deve ocorrer por publicação web e revalidação de cache, sem tentar executar o SDK nativo.
- Recursos de iOS nativo como push, áudio em segundo plano e APIs de sistema não podem ser prometidos apenas por existir uma PWA; devem ser testados no Safari e descritos conforme as limitações reais do iOS.

### Portões de segurança comuns
- Os testes estáticos do iOS/PWA são expostos por `npm run test:ios-pwa`; a auditoria isolada do backend por `npm run audit:backend` e `npm run test:backend-audit`.
- Um build verde no CI não substitui instalação e teste físico em Android e iPhone.
- Nenhum artefato é considerado definitivo antes de verificar a origem do build, assinatura Android, integridade dos arquivos, privacidade do cache e funcionamento com o backend de homologação.
- A publicação/corte para Appwrite/R2 exige projeto de homologação do proprietário, credenciais inseridas diretamente nos segredos do provedor, testes de autorização negativos e aprovação separada. Até lá, Supabase permanece como backend de produção.
