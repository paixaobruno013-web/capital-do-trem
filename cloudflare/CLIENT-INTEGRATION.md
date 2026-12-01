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
