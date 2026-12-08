-- RED Finance Supabase Schema
-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists public.watchlists (
  id text primary key,
  name text not null,
  description text,
  symbols jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portfolio_holdings (
  id text primary key,
  symbol text not null,
  shares numeric not null check (shares > 0),
  avg_cost numeric not null check (avg_cost > 0),
  added_at timestamptz not null default now()
);

-- Keep tables server-managed via Next.js API routes (service role key)
alter table public.watchlists enable row level security;
alter table public.portfolio_holdings enable row level security;

grant all on table public.watchlists to service_role;
grant all on table public.portfolio_holdings to service_role;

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

-- Seed initial INR portfolio holdings
insert into public.portfolio_holdings (id, symbol, shares, avg_cost, added_at)
values
  ('lot-in-1', 'RELIANCE.NS', 25, 1245.0, '2025-05-14T09:30:00Z'),
  ('lot-in-2', 'TCS.NS', 10, 4080.0, '2025-07-02T10:15:00Z'),
  ('lot-in-3', 'HDFCBANK.NS', 30, 1690.5, '2025-08-21T11:20:00Z'),
  ('lot-in-4', 'INFY.NS', 22, 1740.0, '2025-10-10T14:00:00Z')
on conflict (id) do nothing;
