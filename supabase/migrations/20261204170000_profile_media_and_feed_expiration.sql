-- Publicações temporárias no Feed (48h) e arquivos permanentes do perfil (até 6).
-- Colunas novas não recebem expiração retroativa: publicações existentes permanecem intactas.
alter table public.posts
  add column if not exists post_type text not null default 'feed',
  add column if not exists expires_at timestamptz;

alter table public.posts
  drop constraint if exists posts_post_type_check;
alter table public.posts
  add constraint posts_post_type_check check (post_type in ('feed','profile'));

create index if not exists posts_active_feed_expiration_idx
  on public.posts (expires_at)
  where post_type = 'feed' and expires_at is not null;

create index if not exists posts_profile_author_idx
  on public.posts (author_id, created_at desc)
  where post_type = 'profile';

create or replace function public.set_post_lifetime()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.post_type = 'feed' then
    if tg_op = 'INSERT' then
      new.expires_at := now() + interval '48 hours';
    elsif new.expires_at is distinct from old.expires_at then
      new.expires_at := old.expires_at;
    end if;
  elsif new.post_type = 'profile' then
    new.expires_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists set_post_lifetime_before_write on public.posts;
create trigger set_post_lifetime_before_write
before insert or update of post_type, expires_at on public.posts
for each row execute function public.set_post_lifetime();

create or replace function public.enforce_profile_media_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post_author uuid;
  v_post_type text;
  v_count integer;
begin
  select author_id, post_type into v_post_author, v_post_type
  from public.posts where id = new.post_id;

  if not found then
    raise exception 'Publicação não encontrada.';
  end if;
  if v_post_author <> new.owner_id then
    raise exception 'A mídia precisa pertencer ao autor da publicação.';
  end if;

  if v_post_type = 'profile' then
    perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 0));
    select count(*) into v_count
    from public.post_media pm
    join public.posts p on p.id = pm.post_id
    where pm.owner_id = new.owner_id
      and (p.post_type = 'profile' or (p.post_type = 'feed' and p.expires_at is null));

    if v_count >= 6 then
      raise exception 'O perfil permite no máximo 6 fotos ou vídeos permanentes.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_profile_media_limit_before_insert on public.post_media;
create trigger enforce_profile_media_limit_before_insert
before insert on public.post_media
for each row execute function public.enforce_profile_media_limit();
