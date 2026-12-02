# Auditoria de lacunas do schema — segunda linha

Data da atualização: 2026-12-01
Branch: `work/segunda-linha-visual-aprovada-2026-11-30`

## Cobertura de tabelas

O snapshot Supabase contém 32 tabelas relevantes quando consideradas as declarações incrementais. A migration inicial D1 (`0001_core.sql`) preparava 24. A migration `0002_complete_schema_gaps.sql` acrescenta as oito estruturas que faltavam:

- `calls`, `call_participants`, `call_invites`
- `private_gallery_items`
- `supporter_media`
- `discussion_topics`, `discussion_topic_members`, `discussion_topic_messages`

O teste automatizado `scripts/check-cloudflare-migration.py` agora executa as migrations em SQLite limpo, confere as 32 tabelas, índices e integridade referencial. O workflow foi atualizado para executar esse teste.

## Limites funcionais e de segurança

A presença de tabelas não significa que os recursos estejam implementados:
- Chamadas de voz/vídeo continuam pausadas; as três tabelas são apenas estrutura de dados.
- Galeria privada não está liberada: faltam armazenamento privado, URLs temporárias e autorização por proprietário.
- Mídia de apoiadores não está liberada: faltam endpoints administrativos e armazenamento.
- Tópicos de discussão não estão liberados: faltam autenticação e verificação de participação em cada operação.
- Nenhuma política RLS do Supabase é automaticamente transferida para D1. Toda autorização deve ser implementada e testada no Worker.

## Próximas verificações obrigatórias

1. Executar o workflow e corrigir qualquer falha real.
2. Definir provedor de autenticação, verificação de e-mail, recuperação, sessões e revogação.
3. Implementar autorização no Worker para perfil, Feed, música e chat antes de abrir endpoints.
4. Definir armazenamento de mídia sem exigir cartão ou assinatura.
5. Criar testes de integração contra D1 real e testes negativos de acesso entre usuários.
6. Aplicar migrations no D1 somente após revisão e backup; ainda não foram aplicadas.

## Estado honesto — verificação em 01/12/2026

- As migrations estão versionadas no GitHub e o workflow `Verificar preparação do aplicativo` executou com sucesso no commit `581c25f8fc9a73d0bea15780472439d9bef37f68` (run 3127). O workflow inclui a execução das duas migrations em SQLite, validação das 32 tabelas, índices e integridade referencial, além dos testes do Worker e das rotas sociais.
- Essa aprovação confirma testes automatizados em ambiente simulado/CI; não significa que as migrations tenham sido aplicadas ao D1 remoto.
- O Worker ainda não foi publicado e `/api/health` ainda não foi testado ao vivo.
- A autenticação Firebase ainda depende da criação/configuração do projeto e do `FIREBASE_PROJECT_ID` no ambiente Cloudflare.
- O Feed, perfis, música, chat e mídia ainda não foram integrados funcionalmente à interface do aplicativo; os módulos atuais continuam usando Supabase.
- Não há independência confirmada nem liberação para o público. A branch principal permanece intacta.

## Avanço do cliente isolado — 01/12/2026

- Foi criado `cloudflare-client.mjs`, um cliente HTTP isolado para as rotas existentes do Worker: saúde, Feed público paginado, perfil público/privado, criação de publicação, curtidas e comentários.
- O cliente exige HTTPS para hosts remotos, recebe o token Firebase por função injetada, não armazena credenciais e não inicializa nem modifica o Supabase.
- O arquivo foi incluído no pacote web preparado pelo build. O teste `scripts/check-cloudflare-client.mjs` cobre rotas, token, validação de IDs, falhas HTTP e ausência de sessão.
- O workflow executou com sucesso no run 3134, commit `b5e59379480ab2320e0ca4acb9dd7df0e6c121d1`: https://github.com/paixaobruno013-web/capital-do-trem/actions/runs/46665072386
- Limite importante: o cliente ainda não é importado pelas telas do aplicativo e não há URL de Worker nem sessão Firebase de produção. Portanto, esse avanço é preparação testada, não integração ativa nem contingência operacional.
