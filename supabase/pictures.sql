-- Adds profile pictures. Only for projects set up before this was part of schema.sql. Safe to run twice.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar') then
    alter table public.profiles add column avatar text;
    update public.profiles p set avatar = u.raw_user_meta_data ->> 'avatar_url' from auth.users u
    where u.id = p.id and u.raw_user_meta_data ->> 'avatar_url' ~ '^https://lh3\.googleusercontent\.com/[A-Za-z0-9_/=.-]+$';
  end if;
end $$;
alter table public.profiles drop constraint if exists avatar_is_picture;
alter table public.profiles add constraint avatar_is_picture check (length(avatar) < 30000 and (
    avatar ~ '^https://lh3\.googleusercontent\.com/[A-Za-z0-9_/=.-]+$'
    or avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'
  ));

create or replace function public.google_photo(person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select raw_user_meta_data ->> 'avatar_url' from auth.users
  where id = person and length(raw_user_meta_data ->> 'avatar_url') < 1000
    and raw_user_meta_data ->> 'avatar_url' ~ '^https://lh3\.googleusercontent\.com/[A-Za-z0-9_/=.-]+$';
$$;

create or replace function public.portfolio(name text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username', username, 'avatar', avatar, 'weeks', public.weeks_of(id)) from public.profiles where username = lower(name);
$$;

create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username,
    'avatar', p.avatar,
    'weeks', public.weeks_of(p.id),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('username', f.username, 'avatar', f.avatar) order by l.created_at)
      from public.friends l join public.profiles f on f.id = l.friend_id
      where l.user_id = p.id
    ), '[]'::jsonb)
  ) from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.change_username(name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := lower(trim(name));
begin
  if auth.uid() is null then raise exception 'Log in to choose a username.'; end if;
  if wanted is null or wanted !~ '^[a-z0-9_]{3,20}$' then raise exception 'Usernames are 3 to 20 letters, numbers or underscores.'; end if;
  insert into public.profiles (id, username, avatar) values (auth.uid(), wanted, public.google_photo(auth.uid()))
  on conflict (id) do update set username = excluded.username;
  return wanted;
exception when unique_violation then
  raise exception '% is taken. Try another username.', wanted;
end $$;

create or replace function public.set_avatar(picture text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in to change your picture.'; end if;
  update public.profiles set avatar = picture where id = auth.uid();
end $$;

revoke execute on function public.google_photo(uuid), public.set_avatar(text) from public, anon, authenticated;
grant execute on function public.set_avatar(text) to authenticated;
