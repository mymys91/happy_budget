-- HappyBudget step 3: savings goals and investments (silver first, gold-ready).
-- Same privacy rule as before: RLS on, user rows belong to user_id = auth.uid().
-- Money is whole VND (bigint). Investment quantities are in lượng (1 lượng = 37.5 g), 3 decimals.
-- Trades store the total amount paid or received, so a 1 kg bar keeps its exact price after conversion to lượng.

-- ---------------------------------------------------------------------------
-- Savings goals
-- ---------------------------------------------------------------------------
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  target bigint not null check (target > 0),
  deadline date,
  icon text not null default 'piggy-bank',
  color text not null default 'mint',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  constraint savings_goals_id_user_unique unique (id, user_id)
);

alter table public.savings_goals enable row level security;

create policy "Users manage their own savings goals"
  on public.savings_goals for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Money put into (positive) or taken out of (negative) a goal.
create table public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  amount bigint not null check (amount <> 0),
  occurred_on date not null default current_date,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);

create index savings_entries_goal_idx on public.savings_entries (user_id, goal_id, occurred_on desc);

alter table public.savings_entries enable row level security;

create policy "Users manage their own savings entries"
  on public.savings_entries for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Investment trades (buys and sells)
-- ---------------------------------------------------------------------------
create table public.investment_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  asset text not null default 'silver' check (asset in ('silver', 'gold')),
  -- A known price source key ('phuquy', 'ancarat') or a company name the user typed.
  company text not null check (length(trim(company)) between 1 and 60),
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(14, 3) not null check (quantity > 0),
  amount bigint not null check (amount > 0), -- total VND paid (buy) or received (sell)
  occurred_on date not null default current_date,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now()
);

create index investment_trades_user_idx on public.investment_trades (user_id, occurred_on, created_at);

alter table public.investment_trades enable row level security;

create policy "Users manage their own trades"
  on public.investment_trades for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Market prices (public data, not user data)
-- Written only by the scheduled price fetcher with the service role key,
-- which bypasses RLS. Signed-in users can read them.
-- ---------------------------------------------------------------------------
create table public.market_prices (
  id bigint generated always as identity primary key,
  source text not null,       -- 'phuquy', 'ancarat'
  asset text not null check (asset in ('silver', 'gold')),
  product text not null,      -- the product row the price was read from
  buy_price bigint not null check (buy_price > 0),   -- what the company pays you, VND per lượng
  sell_price bigint check (sell_price > 0),          -- what the company charges you, VND per lượng
  fetched_at timestamptz not null default now()
);

create index market_prices_latest_idx on public.market_prices (source, asset, fetched_at desc);

alter table public.market_prices enable row level security;

create policy "Signed-in users can read market prices"
  on public.market_prices for select
  to authenticated
  using (true);

-- Newest price per source and asset.
create view public.latest_market_prices
with (security_invoker = true) as
  select distinct on (source, asset) source, asset, product, buy_price, sell_price, fetched_at
  from public.market_prices
  order by source, asset, fetched_at desc;
