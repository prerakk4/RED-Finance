-- RED Finance Supabase Schema
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.watchlists (
  id text primary key,
  name text not null,
  description text,
  symbols jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrate legacy portfolio_holdings table name -> stock_portfolio_holdings (preserving existing rows)
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'portfolio_holdings'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'stock_portfolio_holdings'
  ) then
    alter table public.portfolio_holdings rename to stock_portfolio_holdings;
  end if;
end $$;

create table if not exists public.stock_portfolio_holdings (
  id text primary key,
  symbol text not null,
  shares numeric not null check (shares > 0),
  avg_cost numeric not null check (avg_cost > 0),
  added_at timestamptz not null default now()
);

create table if not exists public.mf_portfolio_holdings (
  id text primary key,
  symbol text not null,
  units numeric not null check (units > 0),
  avg_nav numeric not null check (avg_nav > 0),
  added_at timestamptz not null default now()
);

-- Keep tables server-managed via Next.js API routes (service role key)
alter table public.watchlists enable row level security;
alter table public.stock_portfolio_holdings enable row level security;
alter table public.mf_portfolio_holdings enable row level security;

grant all on table public.watchlists to service_role;
grant all on table public.stock_portfolio_holdings to service_role;
grant all on table public.mf_portfolio_holdings to service_role;

-- Seed initial named watchlists
insert into public.watchlists (id, name, description, symbols, sort_order)
values
  (
    'wl-abhishek',
    'Abhishek',
    'All Tata Group Stocks',
    '["TCS.NS","TMPV.NS","TMCV.NS","TITAN.NS","TRENT.NS","TATASTEEL.NS","TATAPOWER.NS","TATACONSUM.NS","TATAELXSI.NS","TATATECH.NS","TATACOMM.NS","TATACHEM.NS","INDHOTEL.NS","VOLTAS.NS"]'::jsonb,
    1
  ),
  (
    'wl-shubham',
    'Shubham',
    'Top 5 Banks by Market Cap',
    '["HDFCBANK.NS","ICICIBANK.NS","SBIN.NS","AXISBANK.NS","KOTAKBANK.NS"]'::jsonb,
    2
  ),
  (
    'wl-prerak',
    'Prerak',
    'Top 5 IT Stocks',
    '["TCS.NS","INFY.NS","HCLTECH.NS","WIPRO.NS","TECHM.NS"]'::jsonb,
    3
  )
on conflict (id) do nothing;
