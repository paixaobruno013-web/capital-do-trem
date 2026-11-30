# Segunda linha — infraestrutura Cloudflare

Esta pasta inicia a infraestrutura alternativa do CAPITAL DO TREM. Ela é separada do Supabase e não altera a primeira linha.

## Estado real

- Worker inicial: endpoint `GET /api/health`.
- D1 e R2: bindings declarados, ainda não provisionados.
- Autenticação, perfis, Feed, Stories, músicas e chat: ainda não migrados.
- Nenhuma credencial, senha, chave privada ou chave service-role deve entrar no Git.

## Preparação necessária

1. Criar uma conta Cloudflare do proprietário do projeto.
2. Criar o banco D1 `capital-do-trem` e o bucket R2 `capital-do-trem-media`.
3. Substituir o marcador `PREENCHER_APOS_CRIAR_D1` pelo ID real do D1.
4. Aplicar as migrations SQL e publicar o Worker.
5. Confirmar `/api/health` com resposta `ok: true` antes de conectar qualquer tela do app.

## Ordem de migração

1. Infraestrutura e health check.
2. Autenticação segura e perfis, com autorização no servidor.
3. Feed, publicações e mídia.
4. Stories e perfis públicos.
5. Catálogo musical, uploads privados e playlists.
6. Chat comunitário e conversas privadas em tempo real.
7. Testes Android ponta a ponta e geração de APK de apresentação.

## Regras de segurança e continuidade

- Não migrar nem apagar dados do Supabase durante a contingência.
- Não colocar credenciais administrativas no aplicativo.
- Toda operação de escrita deve validar identidade, propriedade e papel no servidor.
- Mídia privada deve usar URLs assinadas e expiração curta.
- Só considerar a segunda linha independente após os módulos essenciais deixarem de chamar o Supabase e os testes reais passarem.
- Se a conta Cloudflare exigir ação do proprietário, solicitar apenas a etapa necessária; nunca pedir senha ou token no chat.

## Validação automatizada

O workflow `web-check.yml` executa `scripts/check-cloudflare-fallback.mjs` para validar o endpoint de saúde, bindings D1/R2 e a separação em relação ao Supabase. Essa checagem é estática; não substitui provisionamento nem teste real na conta Cloudflare.

## Migration D1 inicial

O arquivo migrations/0001_core.sql prepara as primeiras tabelas centrais e índices, com IDs de usuário opacos. Ele ainda não foi aplicado. O mapa completo, os módulos fora do primeiro lote e os critérios de aceitação estão em MIGRATION-PLAN.md.

O Wrangler está configurado para localizar as migrations em migrations/. Depois de criar o D1 e preencher o database_id, a aplicação deverá ser feita pelo responsável do projeto com o comando de migrations do Wrangler, e validada antes de conectar telas. Não executar no projeto Supabase.
