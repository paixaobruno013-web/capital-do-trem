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

## Estado honesto

- As migrations estão versionadas no GitHub, mas não foram aplicadas ao banco Cloudflare.
- O teste SQLite está adicionado ao CI, mas ainda não há resultado confirmado de execução neste registro.
- O Worker não foi publicado e o endpoint não foi testado ao vivo.
- Não há autenticação nem endpoints funcionais de Feed, perfil, música ou chat na segunda linha.
- A aplicação ainda usa Supabase nos módulos existentes; não há independência confirmada.
- A branch principal permanece intacta.
