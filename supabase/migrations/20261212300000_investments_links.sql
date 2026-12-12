-- 1. Investments beyond silver: gold, crypto, stocks, fund certificates, other.
-- 2. Prices people type themselves for holdings without an automatic price.
-- 3. An expense can be linked to a savings goal or an investment buy.
-- 4. Editing a savings entry keeps its linked expense in step.

-- ---------------------------------------------------------------------------
-- 1. More asset types
-- ---------------------------------------------------------------------------
-- `company` is the holding's name: the company for silver/gold (Phú Quý, SJC),
-- the ticker for stocks and funds (FPT, VESAF), the coin for crypto (BTC).
-- `quantity` is in the asset's base unit: lượng for silver/gold, coins, shares or fund units.
alter table public.investment_trades drop constraint investment_trades_asset_check;
alter table public.investment_trades
  add constraint investment_trades_asset_check
  check (asset in ('silver', 'gold', 'crypto', 'stock', 'fund', 'other'));
alter table public.investment_trades alter column asset drop default;
-- Crypto needs up to 8 decimals.
alter table public.investment_trades alter column quantity type numeric(20, 8);

-- ---------------------------------------------------------------------------
-- 2. Prices typed by the user (VND per base unit), one per holding
-- ---------------------------------------------------------------------------
create table public.holding_prices (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  asset text not null check (asset in ('silver', 'gold', 'crypto', 'stock', 'fund', 'other')),
  company text not null check (length(trim(company)) between 1 and 60),
  price bigint not null check (price > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, asset, company)
);

alter table public.holding_prices enable row level security;

create policy "Users manage their own holding prices"
  on public.holding_prices for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create trigger holding_prices_set_updated_at
  before update on public.holding_prices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Expenses linked to a savings entry or an investment buy
-- ---------------------------------------------------------------------------
-- Lets other tables require "this transaction belongs to the same user".
alter table public.transactions add constraint transactions_id_user_unique unique (id, user_id);

-- Deleting the expense deletes what it created.
alter table public.savings_entries
  add column transaction_id uuid,
  add constraint savings_entries_transaction_fk
    foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade;
create unique index savings_entries_transaction_idx on public.savings_entries (transaction_id) where transaction_id is not null;

alter table public.investment_trades
  add column transaction_id uuid,
  add constraint investment_trades_transaction_fk
    foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade;
create unique index investment_trades_transaction_idx on public.investment_trades (transaction_id) where transaction_id is not null;

-- Adds a transaction and, in the same database transaction, what it pays for.
-- Runs as the signed-in user (security invoker), so Row Level Security applies to every insert.
create or replace function public.add_transaction(
  p_category_id uuid,
  p_amount bigint,
  p_occurred_on date,
  p_note text default null,
  p_goal_id uuid default null,
  p_invest_asset text default null,
  p_invest_company text default null,
  p_invest_quantity numeric default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if p_goal_id is not null and p_invest_asset is not null then
    raise exception 'a transaction links to one goal or one investment, not both';
  end if;

  insert into public.transactions (category_id, amount, occurred_on, note)
    values (p_category_id, p_amount, p_occurred_on, p_note)
    returning id into new_id;

  if p_goal_id is not null then
    insert into public.savings_entries (goal_id, amount, occurred_on, note, transaction_id)
      values (p_goal_id, p_amount, p_occurred_on, p_note, new_id);
  elsif p_invest_asset is not null then
    insert into public.investment_trades (asset, company, side, quantity, amount, occurred_on, note, transaction_id)
      values (p_invest_asset, p_invest_company, 'buy', p_invest_quantity, p_amount, p_occurred_on, p_note, new_id);
  end if;

  return new_id;
end;
$$;

revoke execute on function public.add_transaction(uuid, bigint, date, text, uuid, text, text, numeric) from public, anon;
grant execute on function public.add_transaction(uuid, bigint, date, text, uuid, text, text, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Editing a savings entry
-- ---------------------------------------------------------------------------
create or replace function public.update_savings_entry(
  p_entry_id uuid,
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
  update public.savings_entries
    set amount = p_amount, occurred_on = p_occurred_on, note = p_note
    where id = p_entry_id
    returning transaction_id into linked;
  if not found then
    raise exception 'savings entry % not found', p_entry_id using errcode = 'P0002';
  end if;

  -- The expense that paid into the goal changes with it.
  if linked is not null then
    if p_amount <= 0 then
      raise exception 'an entry paid by an expense must stay positive';
    end if;
    update public.transactions set amount = p_amount, occurred_on = p_occurred_on where id = linked;
  end if;
end;
$$;

revoke execute on function public.update_savings_entry(uuid, bigint, date, text) from public, anon;
grant execute on function public.update_savings_entry(uuid, bigint, date, text) to authenticated;
