-- "Delete my account" from Settings: removes the signed-in user and every row they own.
--
-- security definer so it may delete from auth.users, but it only ever touches the caller (auth.uid()).
-- Transactions are deleted first because categories refuse to go while transactions still use them
-- (on delete restrict); everything else follows auth.users with on delete cascade.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  delete from public.transactions where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
