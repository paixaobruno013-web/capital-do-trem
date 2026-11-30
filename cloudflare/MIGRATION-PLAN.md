# Plano de migração e preparação — segunda linha

## Objetivo e limite de segurança
A segunda linha deve funcionar sem chamadas ao Supabase. A primeira linha permanece preservada como contingência e fonte de comparação. Nenhuma migração de dados ou troca de backend acontece automaticamente.

## Inventário confirmado no projeto
O snapshot supabase/schema.sql e as migrations incrementais mostram estas áreas:
- Identidade e perfis: profiles, admin_users, tipos de conta, bio, cidade, avatar e capas.
- Comunidade: posts, curtidas, comentários, publicações salvas, marcações e mídia associada.
- Música: songs, curtidas, comentários, playlists e faixas de playlists; arquivos hoje vivem em Storage privado.
- Stories: Stories oficiais e pessoais, expiração de 24 horas e metadados de música.
- Conversas: chat de grupo, conversas privadas com convite/aceite, bloqueios, anexos e mídia de visualização única.
- Administração/moderação: aprovação de artistas e músicas, perfis administrativos, exclusão/edição de conteúdo e denúncias/suspensões.
- Recursos adicionais: eventos, tópicos de discussão, presença, instalações, galeria privada, transmissões e gravações.

## Componentes propostos
- Cloudflare Worker: única API pública; autentica cada pedido, valida payloads, aplica autorização por dono/papel e registra auditoria.
- D1: dados relacionais. A migration 0001_core.sql prepara o primeiro conjunto de tabelas sem expor D1 ao navegador.
- R2: arquivos e mídia; objetos privados por padrão, com autorização no Worker e URLs temporárias quando necessário.
- Durable Objects/WebSockets: presença e mensagens em tempo real, depois que os fluxos de autorização estiverem implementados.
- Serviço de autenticação: decisão obrigatória antes de habilitar endpoints. Não reutilizar tokens Supabase, não armazenar senhas em texto puro e não colocar segredos no APK. Precisamos definir provedor, verificação de e-mail, recuperação de conta, sessão e revogação.

## Fases e critérios de saída
1. Provisionamento: conta do proprietário, D1, R2, domínio/Worker e secrets no painel Cloudflare. /api/health deve confirmar D1 acessível e bindings presentes.
2. Autenticação: cadastro/login, verificação de e-mail, recuperação, sessões seguras, logout e revogação; testes de acesso anônimo, usuário comum e administrador.
3. Perfis e Feed: leitura pública somente do conteúdo publicado; escrita/edição/exclusão apenas pelo dono, com controles administrativos separados; mídia privada não pode ser acessada por URL previsível.
4. Stories e música: expiração real, uploads com limites de tamanho/MIME, aprovação e rejeição de faixas, playlists e player persistente.
5. Chat: isolamento entre conversas, convites/aceite, bloqueios, moderação, anexos e WebSocket autenticado; testar tentativa de leitura por terceiro.
6. Migração de dados: exportar do Supabase apenas quando disponível, importar em lote com contagens e checksums, manter cópia de segurança e relatório de divergências. Não apagar a origem.
7. Integração do app: trocar módulo por módulo, com feature flag e fallback controlado; busca por chamadas Supabase deve zerar nos módulos migrados.
8. APK e apresentação: build reproduzível, assinatura original preservada, instalação limpa e testes Android em rede e em falha de rede.

## O que a migration 0001 cobre
Perfis, administradores, artistas, eventos, publicações, configurações, catálogo musical, interações musicais, chat de grupo, conversas privadas e bloqueios, Stories, playlists, interações/salvos/menções do Feed, membros do grupo, instalações e presença. Os IDs de usuários são strings opacas emitidas pelo provedor de autenticação escolhido.

## Ainda não migrado para D1
Mídias de Feed e suas relações completas, anexos de chat, galeria privada de 48h, moderação avançada, chamadas de voz/vídeo, transmissões ao vivo/gravações, tópicos e recursos de apoiadores. Essas áreas exigem mapear integralmente as migrations correspondentes antes de criar tabelas/endpoints.

## Segurança obrigatória
- Nunca confiar em user_id, papel de administrador ou propriedade enviados pelo navegador.
- Não expor binding D1/R2, chaves privadas ou tokens de serviço no frontend.
- Não usar URLs públicas permanentes para mídia privada.
- Aplicar limite de corpo, MIME allowlist, tamanho, rate limit e proteção contra replay onde necessário.
- Chat privado: validar participação e aceite em toda leitura/escrita.
- Admin: autorização verificada no servidor; bootstrap único e controlado pelo proprietário.
- Logar IDs de requisição e eventos de segurança sem registrar senha, token ou conteúdo privado.

## Estado atual honesto
A migration é apenas um artefato versionado; não foi aplicada a um banco. O Worker está apenas preparado com health check; não foi publicado. A conta Cloudflare, D1 e R2 ainda precisam ser provisionados. A aplicação continua dependente do Supabase nos módulos existentes. Nenhuma independência ou prontidão está sendo declarada.
