-- Budget months that follow payday.
--
-- month_start_day = 19 means "December 2026" runs from 19 Dec to 18 Jan.
-- Plans keep their month key (YYYY-MM-01); only the date range of transactions
-- that belong to a month changes. Capped at 28 so every month has that day.

alter table public.profiles
  add column month_start_day smallint not null default 1 check (month_start_day between 1 and 28);

comment on column public.profiles.month_start_day is
  'Day of the month a budget month starts on (1-28). 19 = 19th to 18th of the next month.';

-- delete_category() now cuts at the start of the current *budget* month.
create or replace function public.delete_category(target uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- Months follow Vietnam time, like the app.
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  start_day int := coalesce(
    (select p.month_start_day from public.profiles p where p.id = (select auth.uid())), 1);
  -- Before the start day we are still in last month's budget month.
  cutoff_month date := date_trunc('month', today - (start_day - 1))::date;
  cutoff_date date := cutoff_month + (start_day - 1);
begin
  update public.categories
    set deleted_from = cutoff_month
    where id = target and deleted_from is null;
  if not found then
    raise exception 'category % not found or already deleted', target using errcode = 'P0002';
  end if;

  delete from public.transactions where category_id = target and occurred_on >= cutoff_date;
  delete from public.monthly_plans where category_id = target and month >= cutoff_month;

  -- Nothing left from earlier months: remove the category for good.
  delete from public.categories c
    where c.id = target
      and not exists (select 1 from public.transactions t where t.category_id = c.id)
      and not exists (select 1 from public.monthly_plans p where p.category_id = c.id);
end;
$$;
