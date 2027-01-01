-- Installment expenses: one purchase split into one expense per month.
-- Every month is a normal transaction, so plans, reports and charts need no special case.
-- These columns only tie the months of one purchase together ("3 of 12"). All null = not an installment.
alter table public.transactions
  add column installment_id uuid,
  add column installment_no smallint,
  add column installment_count smallint,
  add constraint transactions_installment_complete check (
    (installment_id is null and installment_no is null and installment_count is null)
    or (
      installment_id is not null and installment_no is not null and installment_count is not null
      and installment_count between 2 and 120
      and installment_no between 1 and installment_count
    )
  );

-- Each month of a purchase exists once. Also makes deleting the remaining months fast.
create unique index transactions_installment_idx
  on public.transactions (user_id, installment_id, installment_no)
  where installment_id is not null;
