# Auditoria de lacunas do schema — segunda linha

Data da leitura: 2026-11-30
Branch: `work/segunda-linha-visual-aprovada-2026-11-30`

## Resultado da comparação

A leitura automática do snapshot `supabase/schema.sql` identificou 28 declarações de tabelas distintas. A migration inicial `cloudflare/migrations/0001_core.sql` contém 24 tabelas. A comparação literal encontrou oito entidades do snapshot que ainda não aparecem na migration D1.

A diferença entre 28 e 24 não deve ser interpretada como uma simples subtração: algumas tabelas da migration D1 são complementares e foram introduzidas por migrations incrementais ou pela modelagem do novo backend. A comparação é um inventário de cobertura, não uma prova de equivalência estrutural.

## Tabelas ainda ausentes no D1

- `calls`
- `call_participants`
- `call_invites`
- `private_gallery_items`
- `supporter_media`
- `discussion_topics`
- `discussion_topic_members`
- `discussion_topic_messages`

## Próximas verificações obrigatórias

1. Conferir cada tabela ausente contra todas as migrations incrementais, incluindo chaves estrangeiras, índices, restrições, RLS e funções associadas.
2. Mapear armazenamento e autorização de mídia privada; não criar URLs públicas permanentes para galerias ou anexos.
3. Definir explicitamente o que fica fora da primeira apresentação. Chamadas de voz/vídeo, tópicos e recursos de apoiadores não podem ser anunciados como migrados sem implementação e testes.
4. Completar a camada de autenticação antes de liberar endpoints de perfil, Feed, música ou chat.
5. Criar testes de integração D1/R2 e testes de autorização com usuário comum, proprietário e administrador.

## Limites desta auditoria

- Não aplicou migrations a nenhum banco.
- Não criou conta Cloudflare, D1, R2 nem publicou Worker.
- Não migrou dados existentes.
- Não removeu nem alterou chamadas Supabase no aplicativo.
- Não declara a segunda linha independente ou pronta.

A primeira linha e a branch principal permanecem preservadas.
