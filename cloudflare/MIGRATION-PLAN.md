# Plano de migração e prontidão — segunda linha

## Regra principal de segurança

A primeira linha Supabase permanece preservada e é a referência de continuidade enquanto a segunda linha não estiver comprovadamente operacional. Nenhuma tela do aplicativo deve trocar de provedor por simples disponibilidade de código. Toda ativação futura será gradual, por módulo, com sinalizador reversível e testes reais.

Não fazer escrita dupla independente nos dois bancos: isso pode criar registros divergentes. Não migrar nem apagar dados de produção sem exportação, cópia de segurança, contagem e verificação de integridade.

## Arquitetura pretendida

- **Identidade:** Firebase Authentication (e-mail/senha e Google), apenas como emissor de identidade. O Worker valida ID tokens Firebase; senhas e tokens não são armazenados pelo cliente Cloudflare.
- **API:** Cloudflare Worker, única porta de entrada para D1. O navegador e o aplicativo não recebem acesso direto ao banco.
- **Banco:** D1 `capital-do-trem`, binding `DB`, ID configurado em `wrangler.toml`.
- **Mídia:** ainda sem provedor habilitado. R2 permanece intencionalmente desativado porque a configuração apresentada ao proprietário exigia etapa de assinatura/cartão. Não armazenar fotos, vídeos ou áudio como BLOB no D1 nem improvisar URLs públicas para conteúdo privado.
- **Clientes:** Android (Capacitor) e iPhone Safari/PWA devem consumir os mesmos contratos de API, com autenticação e tratamento de falhas equivalentes.

## Estado confirmado no repositório

- Quatro migrations versionadas: `0001_core.sql`, `0002_complete_schema_gaps.sql`, `0003_post_moderation.sql` e `0004_catalog_moderation.sql`.
- As migrations preparam 32 tabelas. As quatro migrations ainda não foram aplicadas ao banco D1 remoto; a existência local dessas tabelas não significa que o ambiente remoto esteja pronto.
- Worker implementa APIs de Feed textual, perfis, curtidas/comentários, moderação, catálogos (metadados), Stories somente leitura, chat de grupo textual, conversas privadas textuais, playlists e publicações salvas/próprias.
- O cliente HTTP Cloudflare está isolado e não inicializa nem altera Supabase. Ainda não está conectado às telas principais.
- A autenticação verifica assinatura RS256 via JWKS e valida issuer, audience, expiração, emissão, subject e auth_time. Ainda faltam testes reais com Firebase e D1 remoto; o código não comprova revogação imediata de sessões nem estado de usuário desativado.
- `GET /api/health` verifica D1, tabelas esperadas e formato do Project ID. Não comprova login real, permissões de administrador, mídia, chat completo nem funcionamento de ponta a ponta.
- Worker não publicado; migrations remotas não aplicadas; URL real ainda não confirmada.
- O Feed atual ainda depende de operações Supabase e carrega também catálogo, playlists e Stories. Substituir apenas uma consulta quebraria a paridade.
- No SHA `1733cff495ef1bfcb46d90e05a5d9895479bf039`, preparação web/PWA, auditoria de segurança e testes automatizados de navegação passaram; a compilação Android ainda está em execução nesta atualização. No SHA anterior `761d5233b5e8b553f75d58db6a6415595ef380a6`, Android e navegação passaram. São testes de código/ambiente automatizado, não testes em aparelhos físicos nem publicação.

## Matriz de paridade funcional

| Área | Primeira linha atual | Segunda linha no código | Bloqueio antes de ativar |
|---|---|---|---|
| Login e identidade | Supabase atual | Validador de token Firebase no Worker | Configurar Firebase, testar login/retorno, sessão e autorização reais |
| Perfis | Fluxos existentes | Leitura/edição textual básica | Mídia de avatar/capa, privacidade e testes reais |
| Feed | Publicações e mídia | Leitura/criação textual e moderação | Edição/exclusão, mídia, integração de tela e teste de ponta a ponta |
| Curtidas/comentários | Fluxos existentes | APIs no Worker | Comparar contratos, validar usuário e testar D1 real |
| Stories | Criação/leitura e mídia | Somente leitura de registros | Upload, expiração/remoção/visualizações e mídia segura |
| Música | Catálogo, uploads e player | Metadados públicos e playlists | Upload, armazenamento, URL segura e reprodução |
| Chat em grupo | Recursos de conversa do app | Texto básico | Anexos, áudio, presença, digitação, notificações e interface |
| Mensagens privadas | Fluxos existentes | Texto, convites, aceite e bloqueios | Anexos/áudio/notificações e testes reais de isolamento |
| Pesquisa/eventos | Recursos da primeira linha | Catálogo público de eventos/metadados | Busca completa, administração e mídia |
| Administração | Ferramentas existentes | Filas protegidas por UID Firebase | UID real do proprietário, provisionamento seguro e testes de negação |
| Android | App Capacitor | Cliente HTTP isolado | Integração gradual e teste em aparelho |
| iPhone Safari | PWA | Mesmo cliente web isolado | Integração equivalente e teste real no Safari |

**Regra de paridade:** nenhum módulo migra até que as operações essenciais desse módulo existam nas duas plataformas, incluindo leitura, escrita, edição/exclusão quando aplicável, permissões, mídia, estados de erro e recuperação. Recursos que não têm equivalência permanecem na primeira linha.

## Segurança e dados

1. Nunca confiar em `user_id`, propriedade ou papel administrativo enviados pelo navegador.
2. Nunca conceder administração por e-mail, nome ou handle. Usar somente UID Firebase real confirmado e procedimento documentado em `ADMIN-BOOTSTRAP.md`.
3. Não colocar tokens privados, senhas ou chaves de serviço no APK, JavaScript público ou Git.
4. Aplicar limites de corpo, MIME, tamanho e frequência; revisar CORS e autorização por recurso.
5. Toda leitura de conversa privada deve validar participação e aceite no servidor.
6. Logs não devem registrar tokens, senhas nem conteúdo privado.
7. Antes da migração de dados, exportar, preservar cópia original, importar em lotes e comparar contagens/checksums.
8. Se uma verificação falhar, manter ou retornar o módulo à primeira linha; não apagar dados nem tentar sincronização improvisada.

## Sequência de conclusão

1. **Preparação do proprietário:** configurar secret `CLOUDFLARE_API_TOKEN` e variáveis `CLOUDFLARE_ACCOUNT_ID` e `FIREBASE_PROJECT_ID` diretamente em GitHub Actions. Nunca enviar credenciais no chat. Habilitar `workers.dev` na conta.
2. **Publicação isolada:** executar manualmente o workflow próprio da branch de segunda linha somente após revisar os valores; aplicar migrations remotas, publicar Worker e validar health check. Isso não altera o branch principal nem conecta as telas.
3. **Autenticação real:** testar cadastro, e-mail, Google, retorno ao app, renovação e rejeição de token inválido; testar usuário comum e administrador.
4. **Mídia:** escolher uma solução gratuita e sustentável sem cartão. Até lá, manter mídia na primeira linha.
5. **Integração modular:** criar adaptadores com contratos equivalentes; ativar primeiro leitura não crítica, depois escrita, sempre com feature flag e fallback.
6. **Testes de paridade:** repetir os mesmos cenários em Android e iPhone Safari; testar rede lenta, offline, sessão expirada, falha do Worker e retorno à primeira linha.
7. **Migração de dados:** somente após backups, reconciliação e plano de reversão aprovados.
8. **Liberação:** só declarar segunda linha pronta depois de testes reais, integridade de dados, segurança e experiência equivalente nas duas plataformas.

## O que não está autorizado por segurança operacional

- Não alterar a produção/main nem mesclar PR automaticamente.
- Não publicar a segunda linha sem os segredos e variáveis corretos configurados pelo proprietário.
- Não ativar R2 nem qualquer serviço que exija cartão/assinatura.
- Não remover os bancos D1 existentes nem apagar dados Supabase.
- Não declarar mídia, Stories, música, chat completo ou independência do Supabase como concluídos enquanto os bloqueios acima existirem.

## Estado final honesto

A segunda linha está em preparação no branch isolado. O schema e as APIs textuais/metadados estão versionados e passam pelos testes automatizados disponíveis; ainda não estão publicados nem integrados às telas. A primeira linha permanece preservada. Android e iPhone Safari têm verificações automatizadas, mas ainda exigem testes reais nos aparelhos. Nenhuma migração ou liberação definitiva está declarada.
