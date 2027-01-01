-- Lets people change their username. Only for projects set up before this was part of schema.sql.
create or replace function public.change_username(name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := lower(trim(name));
begin
  if auth.uid() is null then raise exception 'Log in to change your username.'; end if;
  if wanted is null or wanted !~ '^[a-z0-9_]{3,20}$' then raise exception 'Usernames are 3 to 20 letters, numbers or underscores.'; end if;
  update public.profiles set username = wanted where id = auth.uid();
  return wanted;
exception when unique_violation then
  raise exception '% is taken. Try another username.', wanted;
end $$;
revoke execute on function public.change_username(text) from public, anon;
grant execute on function public.change_username(text) to authenticated;
