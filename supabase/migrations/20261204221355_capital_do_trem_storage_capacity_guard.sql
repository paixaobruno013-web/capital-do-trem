-- Keep the Free-plan Storage usage below the 1 GiB quota.
-- Current usage is measured from storage.objects; uploads stop at 800 MiB.
-- The restrictive policy is combined with existing bucket-specific permissions.
create or replace function private.enforce_storage_capacity(p_file_size bigint)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, storage, auth
as $function$
declare
  v_limit_bytes constant bigint := 838860800; -- 800 MiB
  v_used_bytes bigint;
begin
  if auth.uid() is null then
    raise exception 'Envio bloqueado: sessão autenticada necessária.'
      using errcode = '42501';
  end if;

  if p_file_size is null or p_file_size <= 0 then
    raise exception 'Envio bloqueado: tamanho do arquivo inválido.'
      using errcode = '22023';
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

drop policy if exists capital_do_trem_storage_budget_guard on storage.objects;
create policy capital_do_trem_storage_budget_guard
  on storage.objects
  as restrictive
  for insert
  to authenticated
  with check (
    private.enforce_storage_capacity(
      coalesce(nullif(metadata->>'size', '')::bigint, 0)
    )
  );
