-- TasteList's database. Run once in a new Supabase project (SQL Editor).
--
-- The tables are closed to everyone. The site only goes through the functions
-- below, each of which checks who is asking.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  avatar text,
  created_at timestamptz not null default now(),
  constraint avatar_is_picture check (length(avatar) < 30000 and (
    avatar ~ '^https://lh3\.googleusercontent\.com/[A-Za-z0-9_/=.-]+$'
    or avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'
  ))
);

create table public.weeks (
  user_id uuid not null references public.profiles on delete cascade,
  week date not null check (week >= date '2027-01-01' and week < date '2040-01-01' and (week - date '2027-01-01') % 7 = 0),
  songs jsonb not null check (
    case when jsonb_typeof(songs) = 'array' then jsonb_array_length(songs) = 6 else false end
    and length(songs::text) < 12000
  ),
  primary key (user_id, week)
);

create table public.friends (
  user_id uuid not null references public.profiles on delete cascade,
  friend_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index friends_friend_id on public.friends (friend_id);

alter table public.profiles enable row level security;
alter table public.weeks enable row level security;
alter table public.friends enable row level security;
revoke all on public.profiles, public.weeks, public.friends from anon, authenticated;

create function public.weeks_of(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(to_char(week, 'YYYY-MM-DD'), songs), '{}'::jsonb) from public.weeks where user_id = person;
$$;

-- Anyone who knows a username can see that person's songs. Usernames can't be listed.
create function public.portfolio(name text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username', username, 'avatar', avatar, 'weeks', public.weeks_of(id)) from public.profiles where username = lower(name);
$$;

create function public.me() returns jsonb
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

-- Saves one week, or removes it when `list` is null.
create function public.save_week(day date, list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in to save songs.'; end if;
  if list is null or jsonb_typeof(list) = 'null' then
    delete from public.weeks where user_id = auth.uid() and week = day;
  else
    insert into public.weeks (user_id, week, songs) values (auth.uid(), day, list)
    on conflict (user_id, week) do update set songs = excluded.songs;
  end if;
end $$;

create function public.add_friend(name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  person public.profiles;
begin
  if auth.uid() is null then raise exception 'Log in to add friends.'; end if;
  select * into person from public.profiles where username = lower(name);
  if person.id is null then raise exception 'Nobody here is called %.', name; end if;
  if person.id = auth.uid() then raise exception 'That''s you.'; end if;
  if (select count(*) from public.friends where user_id = auth.uid()) >= 500 then raise exception 'You have reached 500 friends.'; end if;
  insert into public.friends (user_id, friend_id) values (auth.uid(), person.id) on conflict do nothing;
  return person.username;
end $$;

create function public.remove_friend(name text) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends where user_id = auth.uid() and friend_id = (select id from public.profiles where username = lower(name));
$$;

-- The photo on the person's Google account, if there is one.
create function public.google_photo(person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select raw_user_meta_data ->> 'avatar_url' from auth.users
  where id = person and length(raw_user_meta_data ->> 'avatar_url') < 1000
    and raw_user_meta_data ->> 'avatar_url' ~ '^https://lh3\.googleusercontent\.com/[A-Za-z0-9_/=.-]+$';
$$;

-- Someone new picks a username after logging in, which creates their profile. Later it renames them:
-- friends stay connected, as they are stored by id, but links with the old username stop working.
create function public.change_username(name text) returns text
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

-- Saves a small square picture, or removes it when `picture` is null.
create function public.set_avatar(picture text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in to change your picture.'; end if;
  update public.profiles set avatar = picture where id = auth.uid();
end $$;

-- Deletes the account and, with it, every song and friend saved under it.
create function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.portfolio(text) to anon, authenticated;
grant execute on function public.me(), public.save_week(date, jsonb), public.add_friend(text), public.remove_friend(text), public.change_username(text), public.set_avatar(text), public.delete_account() to authenticated;
