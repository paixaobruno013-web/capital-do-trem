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
