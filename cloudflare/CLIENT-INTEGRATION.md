# Cliente da segunda linha — integração isolada

O módulo `cloudflare-client.mjs` implementa as rotas atualmente existentes no Worker: saúde, Feed, perfis, moderação, catálogos, Stories somente leitura, chat textual, conversas privadas textuais, playlists, publicações salvas e publicações próprias.

## Garantias

- Não importa, inicializa ou altera o Supabase.
- Não ativa chamadas automaticamente: precisa ser instanciado explicitamente pela aplicação.
- Exige HTTPS para endereços remotos.
- Recebe o token Firebase por uma função `getIdToken`; não guarda senhas nem tokens.
- Envia autenticação somente nas operações protegidas; leitura social aceita sessão opcional.
- Não inclui uploads, reprodução/gestão de músicas, criação e exclusão de Stories, anexos, presença em tempo real, chamadas ou mídia, pois esses fluxos ainda não estão implementados no Worker.

## Uso futuro

```js
import { createCloudflareClient } from './cloudflare-client.mjs';

// A URL e a sessão Firebase serão configuradas somente após a implantação real.
const cloudflare = createCloudflareClient({
  baseUrl: CLOUDFLARE_API_URL,
  getIdToken: async () => firebaseAuth.currentUser?.getIdToken() ?? null
});
```

Não conecte a interface principal nem altere o provedor Supabase até que o Worker esteja publicado, D1 migrado, Firebase configurado e os testes ponta a ponta estejam aprovados. A integração deve ser gradual, módulo por módulo, com retorno seguro à primeira linha enquanto a segunda não estiver pronta.

## Auditoria do ponto de ligação da interface — 01/12/2026

A inspeção do Feed atual encontrou uma dependência direta que impede uma troca segura por simples configuração:

- `home-feed.js` importa estaticamente dez operações de `supabase/auth.js` e chama `initSupabase()` ao carregar o módulo.
- Além das operações do Feed, a mesma tela carrega catálogo musical, playlists e criação de Stories pela primeira linha.
- O cliente Cloudflare já cobre várias APIs de texto e metadados (Feed, moderação, playlists, leitura de Stories, chat e mensagens privadas), mas ainda não cobre edição/exclusão de publicações, upload/entrega de mídia ou reprodução musical.
- Portanto, substituir apenas a consulta de publicações faria a tela ficar parcialmente funcional e poderia quebrar recursos existentes. Nenhuma substituição foi feita.

### Ordem segura para a integração

1. Criar uma camada adaptadora por módulo, mantendo o Supabase como padrão enquanto a segunda linha não passar nos testes.
2. Começar por leitura pública paginada do Feed, com comparação de formato de dados e tratamento de erro.
3. Só depois habilitar criação/curtidas/comentários com token Firebase real e autorização confirmada.
4. Manter música, Stories, edição e mídia na primeira linha até existirem endpoints e armazenamento seguros equivalentes.
5. Fazer a troca por sinalizador explícito e reversível, sem executar migração automática de dados.

**Critério de bloqueio:** não ativar a segunda linha na interface enquanto não houver URL de Worker publicado, D1 migrado, Firebase validado e testes reais de leitura/escrita. Isso evita uma tela híbrida inconsistente e preserva a primeira linha.


## Auditoria de prontidão das rotas — 01/12/2026 (segunda passada)

A inspeção do Worker e das migrations identificou mais dois bloqueios funcionais que precisam ser resolvidos antes de ligar a interface:

- **Publicação/moderação:** `POST /api/posts` grava novas publicações com status `pending`, enquanto `GET /api/feed` lista somente `published`. As rotas administrativas protegidas de aprovação/rejeição já existem no Worker; ainda falta integrá-las à interface e testá-las com D1/Firebase reais.
- **Administração:** o Worker consulta `admin_users` para proteger as filas e decisões de moderação. O provisionamento seguro do UID do administrador e a integração da tela administrativa continuam pendentes.
- **Mídia:** o Feed atual do app usa URLs assinadas do Supabase Storage. O Worker não tem rotas de upload, entrega ou assinatura de mídia, e R2 permanece intencionalmente desativado. O Feed Cloudflare atual é apenas textual.
- **Health check:** `/api/health` verifica conectividade D1, presença das tabelas e formato do identificador Firebase; não comprova que cadastro/login, moderação, uploads ou as funções sociais estão operacionais de ponta a ponta.

### Critérios adicionais antes de qualquer ativação

1. Provisionar o UID administrativo correto em `admin_users` por procedimento seguro e testar que usuários comuns não conseguem moderar; nunca aceitar papel administrativo enviado pelo navegador.
2. Definir se publicações do usuário entram em revisão ou são publicadas diretamente; a resposta da API e a interface devem refletir exatamente esse estado.
3. Escolher armazenamento de mídia sem cartão e implementar upload/entrega segura antes de migrar fotos, vídeos, avatares ou capas.
4. Criar testes de integração que provem: usuário comum não administra; administrador autorizado modera; publicação aprovada aparece no Feed; publicação pendente/rejeitada não aparece.
5. Expandir o health check ou criar verificações separadas para dependências operacionais, sem tratar a presença das tabelas como prova de funcionalidade.

Esses itens foram registrados como lacunas ainda abertas. As rotas existem apenas no código da segunda linha; não foram publicadas nem ativadas na produção, e a primeira linha Supabase continua preservada.


## Moderação de publicações — implementação na segunda linha

O Worker agora oferece:

- `GET /api/admin/posts?status=pending` (também aceita `published` e `rejected`) para listar até 50 publicações por estado.
- `PATCH /api/admin/posts/:id` com `{"status":"published"|"rejected","note":"..." }` para decidir uma publicação pendente.
- Os dois endpoints exigem token Firebase válido e conferem o UID autenticado na tabela `admin_users`. Papel administrativo enviado pelo navegador não é aceito.
- A decisão grava horário, UID do moderador e observação. Apenas itens ainda pendentes podem ser moderados.

### Provisionamento do primeiro administrador

A conta de administrador ainda não pode ser ativada só pelo e-mail. O Firebase emite um UID próprio; esse UID precisa ser obtido depois que a conta correta entrar no Firebase e então inserido na tabela `admin_users` por uma operação administrativa segura no D1. Não use o e-mail como `user_id`, não exponha credenciais no navegador e não insira um UID presumido. Até esse provisionamento, nenhuma conta recebe permissão administrativa.

A migration aditiva `0003_post_moderation.sql` acrescenta os campos de auditoria sem reescrever as migrations anteriores. A verificação local de schema agora exige as três migrations e valida os novos campos. Isso ainda não significa que a migration foi aplicada no banco D1 remoto nem que o Worker foi publicado.


## Filas adicionais de moderação

Além do Feed, o Worker oferece filas administrativas protegidas para `artists`, `events` e `songs`:

- `GET /api/admin/artists?status=pending`
- `GET /api/admin/events?status=pending`
- `GET /api/admin/songs?status=pending`
- `PATCH /api/admin/{artists|events|songs}/:id` com status `published` ou `rejected` e nota opcional.

Todas exigem token Firebase válido e UID presente em `admin_users`. As migrations aditivas `0003_post_moderation.sql` e `0004_catalog_moderation.sql` adicionam auditoria de moderação para posts, artistas e eventos; músicas já possuíam esses campos. Nenhuma dessas migrations foi aplicada ao D1 remoto ainda.


## Catálogos públicos — primeira leitura

A segunda linha disponibiliza `GET /api/catalog/artists`, `GET /api/catalog/events` e `GET /api/catalog/songs`. São consultas públicas somente de itens com status `published`, com limite de 1 a 30 registros. A lista de músicas retorna apenas metadados; não fornece caminho interno de armazenamento nem URL de reprodução. Upload, capas e streaming dependem de armazenamento de mídia e permanecem não implementados.

## Grupo FALA UAI — primeira API textual

O Worker também disponibiliza `GET /api/chat/messages?limit=40` e `POST /api/chat/messages` para mensagens de texto do grupo. Ambos exigem token Firebase válido. O limite de leitura é 1–50 mensagens; o envio aceita somente texto simples de até 1.000 caracteres. A API registra o UID autenticado e dados públicos básicos do perfil. Anexos, áudio, presença em tempo real, mensagens privadas e mídia continuam fora deste primeiro corte; não declarar o chat completo até esses recursos serem implementados e testados.


## Mensagens privadas — primeira API protegida

A segunda linha agora contém rotas para conversas individuais de texto:

- `GET /api/private/conversations`: lista até 50 conversas das quais o usuário autenticado participa, com nome público do outro perfil e prévia da última mensagem.
- `POST /api/private/conversations` com `{"recipient_id":"UID"}`: inicia uma solicitação. A API rejeita conversa consigo mesmo, destinatário inexistente e usuários que se bloquearam mutuamente. A conversa começa como `pending`.
- `PATCH /api/private/conversations/:id` com `{"status":"accepted"}` ou `{"status":"declined"}`: somente o destinatário da solicitação pode responder; uma conversa resolvida não pode ser respondida novamente.
- `GET /api/private/conversations/:id/messages?limit=40`: lista 1–50 mensagens, somente para participantes de uma conversa aceita.
- `POST /api/private/conversations/:id/messages` com `{"content":"..."}`: envia texto simples de até 2.000 caracteres, somente em conversa aceita.
- `POST /api/private/blocks/:uid` e `DELETE /api/private/blocks/:uid`: bloqueia/desbloqueia um usuário. Bloqueios em qualquer direção impedem iniciar ou continuar mensagens.

Todas as rotas exigem token Firebase validado no Worker. O servidor verifica participação em cada conversa e não aceita IDs de remetente fornecidos no corpo. O conteúdo fica limitado a texto: anexos, áudio, chamadas, notificações, presença em tempo real, indicadores de digitação e interface ainda não foram implementados. Os testes atuais cobrem os métodos do cliente, validação de IDs, token Firebase nos pedidos e rejeição de chamadas sem sessão. A criação concorrente de conversas usa inserção idempotente e o aceite trata conflitos de atualização com resposta 409. Ainda são necessários testes de integração com sessões Firebase reais e D1 remoto antes de declarar a função pronta.


## Stories — estado de preparação

As migrations reservam tabelas separadas para Stories administrativos e de usuários, com tipo de mídia, legenda e expiração. A rota de leitura pública já existe; publicação, remoção, visualizações e integração visual continuam pendentes.

A próxima etapa depende de armazenamento de mídia com upload e entrega autenticados. O Worker não deve aceitar URLs arbitrárias enviadas pelo navegador nem gravar arquivos de foto/vídeo como BLOB no D1. O binding de armazenamento ainda não está configurado; portanto, Stories não podem ser considerados disponíveis e nenhum upload será simulado.


## Stories — leitura pública inicial

O Worker oferece `GET /api/stories?limit=30` (limite permitido de 1 a 50). A resposta reúne Stories administrativos publicados e Stories de perfis públicos, somente enquanto `expires_at` estiver no futuro. Perfis privados não entram na consulta. O cliente isolado expõe `getStories({ limit })`.

Esta entrega cobre apenas leitura de registros já existentes. Não cria uploads, não torna URLs arbitrárias confiáveis e não substitui a integração de armazenamento. Publicação, remoção pelo autor, visualizações, anel de Stories e upload continuam pendentes. Antes de liberar a função no aplicativo, configurar armazenamento compatível e testar a entrega de mídia real.


## Playlists pessoais — primeira API

A segunda linha oferece rotas autenticadas para playlists do próprio usuário:

- `GET /api/me/playlists`: lista até 50 playlists do usuário autenticado e a contagem de músicas publicadas.
- `POST /api/me/playlists` com `{"name":"Favoritas"}`: cria playlist com nome de 1 a 60 caracteres; nomes repetidos para o mesmo usuário são rejeitados.
- `GET /api/me/playlists/:id`: lista até 100 músicas publicadas da playlist, ordenadas pela posição.
- `DELETE /api/me/playlists/:id`: exclui playlist própria.
- `POST /api/me/playlists/:id/songs/:songId`: adiciona música somente se estiver publicada.
- `DELETE /api/me/playlists/:id/songs/:songId`: remove música da playlist.

Todas exigem token Firebase e verificam propriedade da playlist no servidor. A API retorna metadados, nunca `storage_path`; reprodução de áudio e upload continuam dependendo de armazenamento de mídia ainda não configurado.


## Publicações salvas — primeira API pessoal

A segunda linha oferece operações autenticadas para os itens salvos pelo próprio usuário:

- `GET /api/me/saved-posts?limit=30`: lista até 50 publicações salvas, somente quando a publicação continua publicada e o perfil autor continua público.
- `POST /api/me/saved-posts/:postId`: salva uma publicação publicada de perfil público; repetir a operação não duplica o registro.
- `DELETE /api/me/saved-posts/:postId`: remove o salvamento do usuário autenticado; a operação é idempotente.

A API não aceita um UID de usuário no corpo: a identidade vem exclusivamente do token Firebase validado. A lista não revela publicações pendentes, rejeitadas ou de perfis privados. A integração visual no aplicativo e os testes ponta a ponta com Firebase/D1 remoto continuam pendentes.


### Publicações do próprio perfil

- `GET /api/me/posts?limit=30` lista somente publicações do usuário autenticado, incluindo status de moderação (`pending`, `published` ou `rejected`). Limite de 1 a 50; não aceita UID enviado pelo cliente.
- Cliente: `getMyPosts({ limit })`. Requer token Firebase.
