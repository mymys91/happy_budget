-- HappyBudget step 2: categories, monthly plan, income and expenses.
-- Same privacy rule as profiles: RLS on, every row belongs to user_id = auth.uid().
-- Money is stored as whole VND in bigint (no decimals, no rounding errors).

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  -- Built-in categories have a preset key (translated in the app) and no name.
  -- Categories the user creates or renames have a name.
  preset text,
  name text check (name is null or length(trim(name)) between 1 and 60),
  icon text not null default 'circle',
  color text not null default 'rose',
  sort_order int not null default 100,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  constraint categories_has_label check (preset is not null or name is not null),
  -- Lets other tables require "this category belongs to the same user".
  constraint categories_id_user_unique unique (id, user_id)
);

create index categories_user_idx on public.categories (user_id, kind, sort_order);

alter table public.categories enable row level security;

create policy "Users manage their own categories"
  on public.categories for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Monthly plan: how much the user plans to spend per expense category per month
-- ---------------------------------------------------------------------------
create table public.monthly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  category_id uuid not null,
  amount bigint not null check (amount >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

alter table public.monthly_plans enable row level security;

create policy "Users manage their own plans"
  on public.monthly_plans for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create trigger monthly_plans_set_updated_at
  before update on public.monthly_plans
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Transactions: real income and expenses
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  amount bigint not null check (amount > 0),
  occurred_on date not null default current_date,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict
);

create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc);

alter table public.transactions enable row level security;

create policy "Users manage their own transactions"
  on public.transactions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Default categories for every user
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_categories(target_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.categories (user_id, kind, preset, icon, color, sort_order)
  select target_user, d.kind, d.preset, d.icon, d.color, d.sort_order
  from (values
    ('income',  'salary',        'briefcase',      'mint',   10),
    ('income',  'bonus',         'gift',           'mint',   20),
    ('income',  'otherIncome',   'coins',          'mint',   30),
    ('expense', 'food',          'utensils',       'peach',  10),
    ('expense', 'market',        'shopping-basket','peach',  20),
    ('expense', 'housing',       'house',          'sky',    30),
    ('expense', 'utilities',     'zap',            'sky',    40),
    ('expense', 'transport',     'bike',           'lilac',  50),
    ('expense', 'kids',          'baby',           'rose',   60),
    ('expense', 'health',        'heart-pulse',    'rose',   70),
    ('expense', 'shopping',      'shirt',          'lilac',  80),
    ('expense', 'entertainment', 'popcorn',        'peach',  90),
    ('expense', 'family',        'users',          'rose',  100),
    ('expense', 'education',     'book-open',      'sky',   110),
    ('expense', 'otherExpense',  'ellipsis',       'gray',  120)
  ) as d(kind, preset, icon, color, sort_order)
  where not exists (select 1 from public.categories c where c.user_id = target_user);
$$;

-- Only the sign-up trigger (and this migration) may call it.
revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- New users: create profile and default categories at sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  perform public.seed_default_categories(new.id);
  return new;
end;
$$;

-- Existing users (signed up before this migration).
select public.seed_default_categories(id) from auth.users;
