-- Corrige a proteção de armazenamento quando Storage ainda não informa metadata.size no INSERT.
-- Mantém o teto interno de 800 MiB e reserva o limite máximo do plano Free (50 MiB)
-- nos casos em que a checagem RLS recebe tamanho nulo ou zero.

create or replace function private.enforce_storage_capacity(p_file_size bigint)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, storage, auth
as $function$
declare
  v_limit_bytes constant bigint := 838860800; -- 800 MiB: 80% da quota gratuita de 1 GiB
  v_used_bytes bigint;
begin
  if auth.uid() is null then
    raise exception 'Envio bloqueado: sessão autenticada necessária.'
      using errcode = '42501';
  end if;

  -- O Storage pode executar a checagem RLS do INSERT antes de preencher
  -- metadata.size. Nesse caso, reserva o limite máximo de upload do plano
  -- Free (50 MiB) para manter o teto conservador sem bloquear toda imagem.
  if p_file_size is null or p_file_size <= 0 then
    p_file_size := 52428800;
  end if;

  perform pg_advisory_xact_lock(hashtext('capital-do-trem-storage-capacity'));

  select
    coalesce(sum(
      case
        when (metadata->>'size') ~ '^[0-9]+$' then (metadata->>'size')::bigint
        else 0
      end
    ), 0)
    + (select coalesce(sum(in_progress_size), 0)::bigint
       from storage.s3_multipart_uploads)
  into v_used_bytes
  from storage.objects
  where coalesce(is_delete_marker, false) = false
    and archived_at is null;

  if v_used_bytes + p_file_size > v_limit_bytes then
    raise exception 'O limite seguro de armazenamento do CAPITAL DO TREM foi atingido. Novos envios estão pausados para proteger o aplicativo. Os arquivos existentes foram preservados.'
      using errcode = 'P0001';
  end if;

  return true;
end;
$function$;

revoke all on function private.enforce_storage_capacity(bigint) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.enforce_storage_capacity(bigint) to authenticated;
