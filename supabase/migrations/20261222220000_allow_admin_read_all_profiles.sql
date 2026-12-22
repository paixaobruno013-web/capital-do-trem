-- Administrators can inspect every account profile for support and moderation.
-- Public users and ordinary authenticated users remain limited by profiles_read_public.
drop policy if exists "profiles_read_admin" on public.profiles;
create policy "profiles_read_admin" on public.profiles
  for select to authenticated
  using ((select private.is_admin()));
