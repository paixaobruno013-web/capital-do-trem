# Cliente da segunda linha — integração isolada

O módulo `cloudflare-client.mjs` implementa somente as rotas já existentes no Worker: saúde, Feed público, perfil público/privado, criação de publicação, curtidas e comentários.

## Garantias

- Não importa, inicializa ou altera o Supabase.
- Não ativa chamadas automaticamente: precisa ser instanciado explicitamente pela aplicação.
- Exige HTTPS para endereços remotos.
- Recebe o token Firebase por uma função `getIdToken`; não guarda senhas nem tokens.
- Envia autenticação somente nas operações protegidas; leitura social aceita sessão opcional.
- Não inclui uploads, músicas, chat, Stories ou chamadas, pois essas rotas ainda não existem na API Cloudflare.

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
- O cliente Cloudflare atual cobre Feed textual e interações sociais básicas, mas ainda não cobre edição/exclusão de publicações, catálogo musical, playlists, Stories, uploads nem os fluxos de mídia.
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

- **Publicação/moderação:** `POST /api/posts` grava novas publicações com status `pending`, enquanto `GET /api/feed` lista somente `published`. Ainda não existe rota administrativa protegida para aprovar/rejeitar publicações nem fluxo de moderação conectado. Portanto, o envio pode retornar sucesso sem a publicação aparecer no Feed.
- **Administração:** a tabela `admin_users` existe no D1, mas o Worker atual não consulta essa tabela nem implementa autorização/rotas administrativas. Não se deve considerar a função de administrador migrada.
- **Mídia:** o Feed atual do app usa URLs assinadas do Supabase Storage. O Worker não tem rotas de upload, entrega ou assinatura de mídia, e R2 permanece intencionalmente desativado. O Feed Cloudflare atual é apenas textual.
- **Health check:** `/api/health` verifica conectividade D1, presença das tabelas e formato do identificador Firebase; não comprova que cadastro/login, moderação, uploads ou as funções sociais estão operacionais de ponta a ponta.

### Critérios adicionais antes de qualquer ativação

1. Implementar moderação com autorização verificada no servidor a partir de `admin_users`; nunca aceitar papel administrativo enviado pelo navegador.
2. Definir se publicações do usuário entram em revisão ou são publicadas diretamente; a resposta da API e a interface devem refletir exatamente esse estado.
3. Escolher armazenamento de mídia sem cartão e implementar upload/entrega segura antes de migrar fotos, vídeos, avatares ou capas.
4. Criar testes de integração que provem: usuário comum não administra; administrador autorizado modera; publicação aprovada aparece no Feed; publicação pendente/rejeitada não aparece.
5. Expandir o health check ou criar verificações separadas para dependências operacionais, sem tratar a presença das tabelas como prova de funcionalidade.

Esses itens foram registrados como lacunas do código existente. Nenhuma rota de produção foi ativada e a primeira linha Supabase continua preservada.
