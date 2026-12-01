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
- Cloudflare Worker: única API pública; a primeira verificação de ID tokens Firebase (RS256/JWKS) e a API protegida de perfil foram implementadas no código. As demais rotas ainda precisam de autenticação/autorização por dono/papel, validação de payloads e auditoria.
- D1: dados relacionais. As migrations 0001 e 0002 preparam 32 tabelas sem expor D1 ao navegador.
- Armazenamento de mídia: ainda sem provedor definido. R2 não será ativado enquanto exigir assinatura/cartão; não usar URLs públicas improvisadas nem gravar mídia sensível em D1.
- Durable Objects/WebSockets: presença e mensagens em tempo real, depois que os fluxos de autorização estiverem implementados.
- Autenticação (implementação inicial no código): Firebase Authentication no plano Spark, somente para identidade (e-mail/senha e Google); não usar Firestore, Storage nem SMS. O Worker usa `jose` com JWKS remoto e valida assinatura RS256, issuer, audience, exp, iat, sub e auth_time. Ainda falta o proprietário criar/configurar o projeto Firebase, definir `FIREBASE_PROJECT_ID` no Worker e executar testes reais no ambiente Cloudflare. Não reutilizar tokens Supabase, não armazenar senhas em texto puro e não colocar segredos no APK.

## Fases e critérios de saída
1. Provisionamento: D1 já foi criado na conta Cloudflare; falta aplicar migrations, publicar Worker e confirmar /api/health. Armazenamento de mídia fica separado até existir opção gratuita sem cartão.
2. Autenticação: cadastro/login, verificação de e-mail, recuperação, sessões seguras, logout e revogação; testes de acesso anônimo, usuário comum e administrador.
3. Perfis e Feed: leitura pública paginada do conteúdo publicado de perfis públicos implementada no Worker; consulta pública de perfis e leitura paginada do Feed já estão no Worker; a criação autenticada de publicações já está implementada com moderação inicial; falta integrar as telas do app e implementar edição/exclusão apenas pelo dono, curtidas, comentários e controles administrativos separados; mídia privada não pode ser acessada por URL previsível.
4. Stories e música: expiração real, uploads com limites de tamanho/MIME, aprovação e rejeição de faixas, playlists e player persistente.
5. Chat: isolamento entre conversas, convites/aceite, bloqueios, moderação, anexos e WebSocket autenticado; testar tentativa de leitura por terceiro.
6. Migração de dados: exportar do Supabase apenas quando disponível, importar em lote com contagens e checksums, manter cópia de segurança e relatório de divergências. Não apagar a origem.
7. Integração do app: trocar módulo por módulo, com feature flag e fallback controlado; busca por chamadas Supabase deve zerar nos módulos migrados.
8. APK e apresentação: build reproduzível, assinatura original preservada, instalação limpa e testes Android em rede e em falha de rede.

## Cobertura atual das migrations D1
As migrations 0001 e 0002 preparam 32 tabelas, incluindo chamadas (estrutura apenas, recurso pausado), galeria privada, mídia de apoiadores e tópicos de discussão. A existência das tabelas não libera esses recursos: autenticação, autorização, armazenamento e endpoints ainda precisam ser implementados e testados.

## O que a migration 0001 cobre
Perfis, administradores, artistas, eventos, publicações, configurações, catálogo musical, interações musicais, chat de grupo, conversas privadas e bloqueios, Stories, playlists, interações/salvos/menções do Feed, membros do grupo, instalações e presença. Os IDs de usuários são strings opacas emitidas pelo provedor de autenticação escolhido.

## Ainda não implementado funcionalmente
Mídias de Feed e suas relações completas, anexos de chat, autorização e armazenamento da galeria privada de 48h, moderação avançada, chamadas de voz/vídeo (pausadas), transmissões ao vivo/gravações, APIs de tópicos e administração de apoiadores. Parte das tabelas já existe, mas nenhum desses fluxos deve ser considerado migrado sem endpoints e testes.

## Configuração pendente de autenticação
O Firebase Auth Spark é a opção candidata porque oferece autenticação por e-mail e provedores sociais no plano sem custo, sem exigir cartão para esses recursos. O app deverá usar Firebase apenas como emissor de identidade; os dados de negócio continuam no D1 e a mídia não vai para Firebase Storage. O projeto Firebase, domínio autorizado, métodos de login, API key pública e Project ID ainda não foram configurados. Não implementar endpoints protegidos até concluir a validação de tokens no Worker.

Referências oficiais:
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/docs/auth/admin/verify-id-tokens
- https://firebase.google.com/docs/reference/rest/auth/

## Segurança obrigatória
- Nunca confiar em user_id, papel de administrador ou propriedade enviados pelo navegador.
- Não expor binding D1, chaves privadas ou tokens de serviço no frontend.
- Não usar URLs públicas permanentes para mídia privada.
- Aplicar limite de corpo, MIME allowlist, tamanho, rate limit e proteção contra replay onde necessário.
- Chat privado: validar participação e aceite em toda leitura/escrita.
- Admin: autorização verificada no servidor; bootstrap único e controlado pelo proprietário.
- Logar IDs de requisição e eventos de segurança sem registrar senha, token ou conteúdo privado.

## Estado atual honesto
As duas migrations D1 estão versionadas e cobrem 32 tabelas; não foram aplicadas ao banco. O Worker agora tem autenticação Firebase inicial e API de perfil no código, mas ainda não foi publicado; /api/health não foi testado ao vivo. A primeira execução completa do CI passou com 66/66 etapas no commit `de5989e`; o ambiente real ainda não foi publicado nem testado. O armazenamento de mídia permanece sem provedor escolhido. A aplicação continua dependente do Supabase nos módulos existentes. Nenhuma independência ou prontidão está sendo declarada.
