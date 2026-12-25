-- Recurring expense reminders: things paid every few weeks, months or years
-- (oil change, toiletries, dental cleaning…). Shown on a calendar with the next due date.
-- Same privacy rule as every table: RLS on, rows belong to user_id = auth.uid().
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  icon text not null default 'bell',
  color text not null default 'sky',
  -- "Every 3 months" = interval_count 3, interval_unit 'month'.
  interval_count integer not null check (interval_count between 1 and 120),
  interval_unit text not null check (interval_unit in ('day', 'week', 'month', 'year')),
  next_due_on date not null,
  last_done_on date,
  -- Usual cost and category, used to log the expense when the reminder is marked done. Both optional.
  amount bigint check (amount is null or amount > 0),
  category_id uuid,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  -- Deleting the category only clears it here (needs Postgres 15+, which Supabase runs).
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id)
);

create index reminders_user_due_idx on public.reminders (user_id, next_due_on);

alter table public.reminders enable row level security;

create policy "Users manage their own reminders"
  on public.reminders for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Marks a reminder done on p_done_on and moves it to p_next_due_on (worked out by the app).
-- With an amount and category it also logs the expense, in the same database transaction.
create or replace function public.complete_reminder(
  p_reminder_id uuid,
  p_done_on date,
  p_next_due_on date,
  p_amount bigint default null,
  p_category_id uuid default null,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.reminders
    set last_done_on = p_done_on, next_due_on = p_next_due_on
    where id = p_reminder_id;
  if not found then
    raise exception 'reminder % not found', p_reminder_id using errcode = 'P0002';
  end if;

  if p_amount is not null and p_category_id is not null then
    insert into public.transactions (category_id, amount, occurred_on, note)
      values (p_category_id, p_amount, p_done_on, p_note);
  end if;
end;
$$;

revoke execute on function public.complete_reminder(uuid, date, date, bigint, uuid, text) from public, anon;
grant execute on function public.complete_reminder(uuid, date, date, bigint, uuid, text) to authenticated;
