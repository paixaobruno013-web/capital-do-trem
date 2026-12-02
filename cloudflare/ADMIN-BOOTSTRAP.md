# Bootstrap seguro do administrador — CAPITAL DO TREM

Este procedimento só deve ser executado depois de o Worker estar publicado, o D1 remoto estar migrado e o login Firebase real ter sido testado.

## Regra principal

A autorização administrativa é vinculada ao **UID imutável do Firebase**, nunca ao e-mail, nome de exibição, username ou valor enviado pelo navegador. Não existe cadastro público de administrador. Não inserir UID presumido nem promover alguém por comparação de e-mail.

## Obter o UID correto

1. O proprietário entra no aplicativo usando a conta Google/e-mail definida para administração.
2. No Firebase Console, abre Authentication → Users.
3. Localiza a conta pelo e-mail confirmado e copia o campo **User UID**.
4. Confere cuidadosamente que o UID pertence à conta administradora pretendida. Não enviar token de login, senha ou código de recuperação para o GitHub ou para o chat.

## Conceder acesso no D1

Somente o proprietário, autenticado no painel Cloudflare, deve executar uma única inserção no banco D1 **capital-do-trem** após confirmar o UID:

```sql
INSERT INTO admin_users (user_id)
VALUES ('COLE_AQUI_O_UID_CONFIRMADO')
ON CONFLICT(user_id) DO NOTHING;
```

Substituir o texto de exemplo pelo UID real. Não executar com o texto literal. Não inserir e-mail. Não alterar tabelas de perfil para simular privilégios.

## Verificar e revogar

```sql
SELECT user_id FROM admin_users
WHERE user_id = 'UID_CONFIRMADO';
```

Para revogar, confirmar duas vezes o UID e executar:

```sql
DELETE FROM admin_users
WHERE user_id = 'UID_CONFIRMADO';
```

Nunca apagar ou alterar outros registros como parte do bootstrap.

## Cuidados

- Não colocar UID de administrador em código frontend, APK, variável pública ou arquivo versionado.
- Não conceder privilégios por nome ou e-mail.
- Não habilitar rotas administrativas antes de testar a autenticação Firebase real.
- Registrar quem recebeu acesso e quando, fora do repositório.
- O procedimento não migra dados do Supabase e não ativa armazenamento de mídia.
