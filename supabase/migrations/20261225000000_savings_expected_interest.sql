-- Expected interest on a savings entry, typed by the user in whole VND.
-- It counts toward the goal but never touches the linked expense in public.transactions.
-- Safe to run before the new app version is live: the old app keeps working.
alter table public.savings_entries
  add column expected_interest bigint not null default 0,
  add constraint savings_entries_expected_interest_check
    check (expected_interest = 0 or (expected_interest > 0 and amount > 0));

-- Same function with one more parameter. The old version is dropped first,
-- otherwise both would match a call without p_expected_interest.
drop function public.update_savings_entry(uuid, bigint, date, text);

create function public.update_savings_entry(
  p_entry_id uuid,
  p_amount bigint,
  p_occurred_on date,
  p_note text default null,
  p_expected_interest bigint default 0
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  linked uuid;
begin
  update public.savings_entries
    set amount = p_amount, occurred_on = p_occurred_on, note = p_note, expected_interest = p_expected_interest
    where id = p_entry_id
    returning transaction_id into linked;
  if not found then
    raise exception 'savings entry % not found', p_entry_id using errcode = 'P0002';
  end if;

  -- The expense that paid into the goal changes with it: only the money put in, not the interest.
  if linked is not null then
    if p_amount <= 0 then
      raise exception 'an entry paid by an expense must stay positive';
    end if;
    update public.transactions set amount = p_amount, occurred_on = p_occurred_on where id = linked;
  end if;
end;
$$;

revoke execute on function public.update_savings_entry(uuid, bigint, date, text, bigint) from public, anon;
grant execute on function public.update_savings_entry(uuid, bigint, date, text, bigint) to authenticated;
