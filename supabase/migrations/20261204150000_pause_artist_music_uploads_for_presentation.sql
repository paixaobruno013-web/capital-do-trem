-- Pausa temporária de novos envios musicais por MCs/DJs durante a preparação da apresentação.
-- O catálogo existente, as faixas publicadas e os arquivos de áudio não são alterados nem removidos.
-- Somente o administrador pode inserir novas faixas e novos objetos no bucket musical.

drop policy if exists "require_registered_user" on public.songs;
drop policy if exists "songs_insert_registered_users" on public.songs;
drop policy if exists "songs_insert_own_pending" on public.songs;
drop policy if exists "songs_insert_admin_only" on public.songs;
drop policy if exists "songs_insert_artist_or_admin" on public.songs;
drop policy if exists "songs_insert_admin_or_artist" on public.songs;
drop policy if exists "songs_insert_artist_published_or_admin" on public.songs;
drop policy if exists "songs_insert_artist_pending_or_admin" on public.songs;

create policy "songs_insert_admin_only" on public.songs
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select private.is_admin())
);

drop policy if exists "audio_upload_registered_users" on storage.objects;
drop policy if exists "audio_upload_own_folder" on storage.objects;
drop policy if exists "audio_upload_admin_only" on storage.objects;
drop policy if exists "audio_upload_artist_or_admin" on storage.objects;
drop policy if exists "audio_upload_admin_or_artist" on storage.objects;
drop policy if exists "audio_upload_artist_own_folder_or_admin" on storage.objects;

create policy "audio_upload_admin_only" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'capital-do-trem-audio'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_admin())
);
