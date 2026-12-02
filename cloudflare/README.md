# Segunda linha — infraestrutura Cloudflare

Esta pasta prepara a infraestrutura alternativa do CAPITAL DO TREM, separada do Supabase. A primeira linha permanece preservada.

## Estado real confirmado no repositório

- Worker: endpoint `GET /api/health`.
- Autenticação: primeira implementação de verificação de ID tokens Firebase (RS256/JWKS), com validação de issuer, audience, expiração, emissão, subject e auth_time.
- Perfil: endpoints protegidos `GET /api/me/profile` e `PATCH /api/me/profile`; o cliente não escolhe o user_id e não pode alterar account_type nem campos administrativos. Endpoint público `GET /api/profiles/:userId` só retorna campos básicos quando `is_public = 1`.
- Feed: `GET /api/feed` lista somente publicações aprovadas de perfis públicos, com paginação e limite de 30. `POST /api/posts` exige token Firebase e cria publicação `pending`, usando o autor do token. Interações: `GET /api/posts/:id/like` e `GET /api/posts/:id/comments` expõem contagens/lista apenas para posts públicos; `POST`/`DELETE /api/posts/:id/like` e `POST /api/posts/:id/comments` exigem autenticação Firebase. O autor do comentário vem do token e do perfil no D1; campos extras enviados pelo cliente são rejeitados.
- CORS: lista restrita de origens web/Capacitor; preflight OPTIONS validado para GET, POST, PATCH e DELETE. GET de curtidas aceita token opcional para retornar `liked_by_me` sem exigir login para a contagem pública.
- D1: binding `DB` configurado no `wrangler.toml` para o banco `capital-do-trem`, criado pelo proprietário na Cloudflare.
- Schema: quatro migrations versionadas, com 32 tabelas e índices; ainda não aplicadas ao banco remoto.
- Testes: verificações automatizadas cobrem health, as 32 tabelas, falta de D1, configuração de autenticação, bloqueio anônimo, CORS, assinatura JWT, rejeição de audience incorreta, bloqueio de autoelevação administrativa, paginação/privacidade do Feed e interações de curtidas/comentários. A aprovação no CI valida apenas o código simulado; não comprova publicação nem funcionamento no ambiente Cloudflare real.
- R2: deliberadamente fora da configuração porque a ativação apresentada ao proprietário exigia uma etapa de assinatura/cartão. Não ativar nem adicionar cartão.
- APIs já preparadas: Feed textual, perfis, moderação, curtidas/comentários, Stories somente leitura, catálogos públicos, chat de grupo textual, mensagens privadas textuais, playlists, publicações salvas e listagem das próprias publicações. Ainda não há integração dessas rotas nas telas nem execução no ambiente real.
- Worker: ainda não publicado; o endpoint de saúde ainda não foi testado ao vivo.
- Cliente HTTP isolado: `cloudflare-client.mjs` foi incluído no pacote web e testado no CI. Ele cobre as rotas implementadas no Worker, mas ainda não é chamado pelas telas; exige URL real e token Firebase.

## Configuração pendente do proprietário

1. Criar/configurar o projeto Firebase no plano sem custo e ativar somente e-mail/senha e Google, sem telefone/SMS.
2. Configurar no Worker a variável pública de ambiente `FIREBASE_PROJECT_ID` com o ID exato do projeto Firebase. Não enviar esse valor como senha; ele é identificador de projeto.
3. Configurar o domínio de retorno autorizado do aplicativo no Firebase.
4. Aplicar as quatro migrations D1 e publicar o Worker depois de o CI passar. As rotas novas ainda não estão conectadas à interface.
5. Confirmar `/api/health` e testar cadastro/login antes de ligar o app ao endpoint.

Não compartilhar senhas, tokens de acesso, chaves privadas ou códigos de recuperação no chat. Não ativar Firebase Storage/Firestore nem R2 nesta etapa.

## Administração inicial

O bootstrap do administrador deve ser feito somente pelo proprietário, após o primeiro login real, usando o UID confirmado no Firebase Authentication. O procedimento seguro de concessão, verificação e revogação está em `cloudflare/ADMIN-BOOTSTRAP.md`. Nunca conceder acesso administrativo por e-mail, nome ou valor vindo do navegador.

## Próximas etapas técnicas

1. Confirmar os testes do Worker no GitHub Actions.
2. Publicar o Worker e validar autenticação no ambiente Cloudflare.
3. Concluir o perfil (avatar/capa e permissões administrativas) com armazenamento de mídia definido.
4. Completar as rotas ausentes de edição/exclusão, upload e entrega de mídia, publicação/gestão de Stories e reprodução musical; em seguida integrar gradualmente as telas.
5. Escolher armazenamento de mídia gratuito sem cartão antes de habilitar uploads. Não usar URLs públicas improvisadas nem armazenar mídia sensível diretamente em D1.
6. Implementar chat somente após autenticação, autorização e isolamento de conversas estarem testados.
7. Integrar o app módulo por módulo com feature flag e fallback, preservando a primeira linha.
8. Fazer testes reais Android e iPhone Safari antes de declarar a segunda linha pronta.

## Proteção de consumo na borda

O Worker usa o limitador nativo da Cloudflare (API_RATE_LIMITER) com 240 chamadas por minuto por IP e localidade. A decisão é aproximada e pode ultrapassar o limite enquanto os contadores são atualizados; redes móveis e NAT podem compartilhar IP entre várias pessoas. O limitador evita gravar contadores no D1 e falha de forma fechada se estiver ausente ou indisponível em produção.

**Importante:** esse mecanismo não é um teto global de custos nem substitui o acompanhamento de uso, limites de gastos/alertas da conta e paginação/limites de payload. Ele não autoriza habilitar mídia pesada, R2, chamadas ou uploads. Não armazenar arquivos no D1.

## Segurança obrigatória

- Nunca confiar em `user_id`, papel de administrador ou propriedade enviados pelo navegador.
- Não expor binding D1, chaves privadas ou tokens de serviço no frontend.
- Não colocar segredos no APK nem no Git.
- Aplicar limites de corpo, MIME, tamanho e frequência nos endpoints.
- Chat privado: validar participação e aceite em toda leitura e escrita.
- Administração: autorização verificada no servidor; bootstrap único e controlado pelo proprietário.
- Não registrar senhas, tokens ou conteúdo privado em logs.

## Regra de prontidão

A segunda linha só será considerada pronta quando as migrations estiverem aplicadas, o Worker publicado e saudável, autenticação e APIs protegidas estiverem configuradas, os módulos essenciais do app estiverem integrados e os testes reais tiverem passado. Até lá, a primeira linha permanece preservada e nenhuma independência do Supabase será declarada.


## Publicação controlada pelo GitHub Actions

O fluxo `.github/workflows/cloudflare-deploy.yml` foi preparado para publicar somente a branch isolada da segunda linha. Ele não é acionado por push e recusa qualquer branch diferente de `work/segunda-linha-visual-aprovada-2026-11-30`. A publicação é manual, serializada e aplica as migrations remotas antes de publicar o Worker; depois exige health check com 32/32 tabelas e autenticação configurada.

Antes de executar, configure em **Settings → Secrets and variables → Actions**:

- Secret `CLOUDFLARE_API_TOKEN`: token da Cloudflare com permissões necessárias para editar Workers e D1 no escopo da conta/projeto.
- Variable `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare.
- Variable `FIREBASE_PROJECT_ID`: ID do projeto Firebase (não é chave privada nem senha).
- O fluxo identifica automaticamente a URL `workers.dev` gerada pelo Wrangler; não é necessário cadastrar `CLOUDFLARE_WORKER_URL`. O domínio `workers.dev` precisa estar habilitado na conta Cloudflare.

O fluxo não imprime o token e não altera o branch `main`. Não execute até que os três valores estejam corretos e o banco D1 `capital-do-trem` seja o destino desejado. R2 continua desativado; esta publicação não habilita upload/entrega de mídia. O health check valida a API, o schema e a configuração do Firebase, mas não substitui testes de login real nem a integração das telas do aplicativo.
