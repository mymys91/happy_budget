-- Editing an investment trade. A buy paid by an expense (transaction_id) keeps
-- that expense in step, like update_savings_entry() does for savings.
create or replace function public.update_investment_trade(
  p_trade_id uuid,
  p_side text,
  p_quantity numeric,
  p_amount bigint,
  p_occurred_on date,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  linked uuid;
begin
  update public.investment_trades
    set side = p_side, quantity = p_quantity, amount = p_amount, occurred_on = p_occurred_on, note = p_note
    where id = p_trade_id
    returning transaction_id into linked;
  if not found then
    raise exception 'trade % not found', p_trade_id using errcode = 'P0002';
  end if;

  if linked is not null then
    if p_side <> 'buy' then
      raise exception 'a buy paid by an expense must stay a buy';
    end if;
    update public.transactions set amount = p_amount, occurred_on = p_occurred_on where id = linked;
  end if;
end;
$$;

revoke execute on function public.update_investment_trade(uuid, text, numeric, bigint, date, text) from public, anon;
grant execute on function public.update_investment_trade(uuid, text, numeric, bigint, date, text) to authenticated;
