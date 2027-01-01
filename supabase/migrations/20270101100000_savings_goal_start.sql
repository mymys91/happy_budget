-- Start date of a savings goal, used to count the months of its plan.
-- Goals that already exist start in December 2026; new ones get the date typed in the form
-- (today by default, so the old app version keeps working until the new one is live).
alter table public.savings_goals
  add column started_on date not null default date '2026-12-01';

alter table public.savings_goals
  alter column started_on set default current_date;
