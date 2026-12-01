# Segunda linha — infraestrutura Cloudflare

Esta pasta prepara a infraestrutura alternativa do CAPITAL DO TREM, separada do Supabase. A primeira linha permanece preservada.

## Estado real confirmado no repositório

- Worker: implementado somente o endpoint público `GET /api/health`.
- D1: binding `DB` configurado no `wrangler.toml` para o banco `capital-do-trem`, criado pelo proprietário na Cloudflare.
- Schema: duas migrations versionadas, com 32 tabelas e índices; ainda não aplicadas ao banco remoto.
- R2: deliberadamente fora da configuração porque a ativação apresentada ao proprietário exigia uma etapa de assinatura/cartão. Não ativar nem adicionar cartão.
- Autenticação, perfis, Feed, Stories, músicas, chat e mídia: ainda não migrados funcionalmente.
- Worker: ainda não publicado; o endpoint de saúde ainda não foi testado ao vivo.

## Próximas etapas

1. Validar automaticamente o código e as migrations localmente no GitHub Actions.
2. Configurar um provedor de identidade gratuito sem SMS/cartão, somente depois de o proprietário criar o projeto e habilitar os métodos escolhidos.
3. Implementar verificação de identidade no Worker antes de qualquer endpoint protegido.
4. Aplicar as migrations ao D1 remoto e conferir as tabelas.
5. Publicar o Worker e confirmar `/api/health` com resposta `ok: true`.
6. Implementar APIs por etapas: perfil e Feed primeiro; depois Stories e música; chat por último.
7. Escolher armazenamento de mídia gratuito sem cartão antes de habilitar uploads. Não usar URLs públicas improvisadas nem armazenar mídia sensível diretamente em D1.
8. Integrar o app módulo por módulo com feature flag e fallback, preservando a primeira linha.
9. Fazer testes reais Android e iPhone Safari antes de declarar a segunda linha pronta.

## Segurança obrigatória

- Nunca confiar em `user_id`, papel de administrador ou propriedade enviados pelo navegador.
- Não expor binding D1, chaves privadas ou tokens de serviço no frontend.
- Não colocar segredos no APK nem no Git.
- Aplicar limites de corpo, MIME, tamanho e frequência nos endpoints.
- Chat privado: validar participação e aceite em toda leitura e escrita.
- Administração: autorização verificada no servidor; bootstrap único e controlado pelo proprietário.
- Não registrar senhas, tokens ou conteúdo privado em logs.

## Validação automatizada

O workflow `.github/workflows/web-check.yml` valida os arquivos do Worker, o schema e executa as migrations em SQLite em memória. Essas verificações automatizadas não aplicam migrations ao D1 remoto, não publicam o Worker e não substituem o teste real da API.

## Regra de prontidão

A segunda linha só será considerada pronta quando as migrations estiverem aplicadas, o Worker publicado e saudável, a autenticação e as APIs protegidas estiverem implementadas, os módulos essenciais do app estiverem integrados e os testes reais tiverem passado. Até lá, a primeira linha permanece preservada e nenhuma independência do Supabase será declarada.
