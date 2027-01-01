-- Friends now have to accept, and songs are only shown between friends.
-- Only for projects set up before this was part of schema.sql. Safe to run twice.
alter table public.friends add column if not exists accepted_at timestamptz;
-- Two people who had already added each other are friends. Everyone else's become requests.
update public.friends a set accepted_at = now() from public.friends b
where a.user_id = b.friend_id and a.friend_id = b.user_id and a.accepted_at is null;
delete from public.friends a using public.friends b
where a.user_id = b.friend_id and a.friend_id = b.user_id and a.user_id > b.user_id;
create unique index if not exists friends_pair on public.friends (least(user_id, friend_id), greatest(user_id, friend_id));
drop function if exists public.add_friend(text);

-- Two people are friends once a request between them, in either direction, has been accepted.
create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friends
    where accepted_at is not null and ((user_id = a and friend_id = b) or (user_id = b and friend_id = a))
  );
$$;

-- Someone's songs, for themselves and their friends only.
create or replace function public.portfolio(name text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username', username, 'avatar', avatar, 'weeks', public.weeks_of(id))
  from public.profiles
  where username = lower(name) and (id = auth.uid() or public.are_friends(id, auth.uid()));
$$;

create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username,
    'avatar', p.avatar,
    'weeks', public.weeks_of(p.id),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('username', f.username, 'avatar', f.avatar) order by l.accepted_at)
      from public.friends l join public.profiles f on f.id = case when l.user_id = p.id then l.friend_id else l.user_id end
      where p.id in (l.user_id, l.friend_id) and l.accepted_at is not null
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object('username', f.username, 'avatar', f.avatar) order by l.created_at)
      from public.friends l join public.profiles f on f.id = l.user_id
      where l.friend_id = p.id and l.accepted_at is null
    ), '[]'::jsonb),
    'sent', coalesce((
      select jsonb_agg(f.username order by l.created_at)
      from public.friends l join public.profiles f on f.id = l.friend_id
      where l.user_id = p.id and l.accepted_at is null
    ), '[]'::jsonb)
  ) from public.profiles p where p.id = auth.uid();
$$;

-- Asks someone to be friends. If they had already asked, this accepts. Returns 'friends' or 'sent'.
create or replace function public.request_friend(name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  person uuid;
begin
  if me is null then raise exception 'Log in to add friends.'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'Choose a username first.'; end if;
  select id into person from public.profiles where username = lower(name);
  if person is null then raise exception 'Can''t find %. Check the spelling.', name; end if;
  if person = me then raise exception 'That''s your own username.'; end if;
  update public.friends set accepted_at = now() where user_id = person and friend_id = me and accepted_at is null;
  if public.are_friends(me, person) then return 'friends'; end if;
  if (select count(*) from public.friends where user_id = me) >= 500 then raise exception 'You have reached 500 friends.'; end if;
  insert into public.friends (user_id, friend_id) values (me, person) on conflict do nothing;
  return 'sent';
end $$;

-- Accepts or declines a request someone sent to the person asking.
create or replace function public.answer_request(name text, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  person uuid := (select id from public.profiles where username = lower(name));
begin
  if accept then
    update public.friends set accepted_at = now() where user_id = person and friend_id = auth.uid() and accepted_at is null;
    if not found and not coalesce(public.are_friends(person, auth.uid()), false) then raise exception 'That request was taken back.'; end if;
  else
    delete from public.friends where user_id = person and friend_id = auth.uid() and accepted_at is null;
  end if;
end $$;

-- Ends a friendship for both people, or takes back a request.
create or replace function public.remove_friend(name text) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends f using public.profiles p
  where p.username = lower(name) and ((f.user_id = auth.uid() and f.friend_id = p.id) or (f.user_id = p.id and f.friend_id = auth.uid()));
$$;

revoke execute on function public.are_friends(uuid, uuid), public.portfolio(text), public.request_friend(text), public.answer_request(text, boolean) from public, anon, authenticated;
grant execute on function public.portfolio(text), public.request_friend(text), public.answer_request(text, boolean) to authenticated;
