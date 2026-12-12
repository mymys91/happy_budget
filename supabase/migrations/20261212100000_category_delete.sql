-- Deleting a category without changing past months.
--
-- A deleted category keeps its row, so old months still show their plans and
-- transactions under the right name and icon. From the month it was deleted on,
-- it disappears: its plans and transactions from that month onward are removed,
-- and the app hides it everywhere for that month and later.

alter table public.categories
  add column deleted_from date check (deleted_from is null or extract(day from deleted_from) = 1);

comment on column public.categories.deleted_from is
  'First month (YYYY-MM-01) the category no longer exists in. Null = not deleted.';

-- Runs as the signed-in user (security invoker), so Row Level Security still
-- limits every statement to that user's own rows.
create or replace function public.delete_category(target uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- Months follow Vietnam time, like the app.
  cutoff date := date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  update public.categories
    set deleted_from = cutoff
    where id = target and deleted_from is null;
  if not found then
    raise exception 'category % not found or already deleted', target using errcode = 'P0002';
  end if;

  delete from public.transactions where category_id = target and occurred_on >= cutoff;
  delete from public.monthly_plans where category_id = target and month >= cutoff;

  -- Nothing left from earlier months: remove the category for good.
  delete from public.categories c
    where c.id = target
      and not exists (select 1 from public.transactions t where t.category_id = c.id)
      and not exists (select 1 from public.monthly_plans p where p.category_id = c.id);
end;
$$;

revoke execute on function public.delete_category(uuid) from public, anon;
grant execute on function public.delete_category(uuid) to authenticated;
