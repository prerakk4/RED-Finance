# RED Finance

A Google Finance–inspired market & portfolio tracker built with **Next.js 15**, **TypeScript**, and **Tailwind CSS**, focused on the **Indian Stock Market (NSE & BSE)**, **Indian Mutual Funds (AMFI)**, and global markets — with live quotes, `#EFF6FF` light canvas, and **Supabase** persistence.

## Screenshots

### Market Dashboard (NIFTY 50, Indices, Market Trends, Watchlists & Stock/MF Portfolios)
![RED Finance Market Dashboard](./docs/dashboard.png)

### Detail View (Interactive Chart, 52-Week Range, Key Statistics & Peers)
![RED Finance Stock Detail](./docs/stock-detail.png)

## Features
- **Indian & Global Market Strip:** NIFTY 50 (`^NSEI`), BSE SENSEX (`^BSESN`), NIFTY Bank (`^NSEBANK`), NIFTY IT (`^CNXIT`), plus US, Europe, Asia, Currencies, Crypto, and Futures tabs.
- **Complete NSE Stock & ETF Coverage:** Search and track **3,010+ NSE securities** (`2,642` equities and `368` ETFs, including `GOLDBEES.NS`, `NIFTYBEES.NS`, `BANKBEES.NS`, `HAL.NS`, `JIOFIN.NS`, and more) with a dedicated **NSE ETFs** tab.
- **Live Indian Mutual Funds (AMFI / `api.mfapi.in`):** Search across **38,000+ AMFI mutual fund schemes** by fund name or scheme code (`MF-<schemeCode>`), view live NAVs, multi-timeframe NAV history charts, AMC / category details, and browse curated Direct Growth funds under **Market Trends → Mutual Funds**.
- **Interactive Charts & Detail Pages:** Timeframes (`1D`, `5D`, `1M`, `6M`, `YTD`, `1Y`, `5Y`, `MAX`), crosshair hover readout, 52-week range bar, key statistics, company/fund profile, peers, and live news.
- **Split Stock & MF Portfolios + Combined Summary:**
  - **Stock Portfolio** (`#stock-portfolio`): Tracks equity/ETF holdings with strict integer share validation, average cost, day's gain, and total P&L.
  - **MF Portfolio** (`#mf-portfolio`): Dedicated mutual fund tracker supporting fractional units, AMFI scheme autocomplete, and average NAV.
  - **Total Portfolio Amount** (`#total-portfolio`): Combined valuation view summing Stock Portfolio + MF Portfolio with asset allocation percentages, combined day's gain, and total P&L.
- **Named Watchlists:** Preloaded with **Abhishek** (Tata Group stocks), **Shubham** (Top 5 Banks), and **Prerak** (Top 5 IT stocks), plus custom watchlists supporting both stocks and mutual funds.
- **Quick Navbar Shortcuts:** **Stock Portfolio**, **MF Portfolio**, an **Economic Times (`ET`)** quick link, live 10s auto-refresh toggle, and light (`#EFF6FF`) / dark mode toggle.
- **Live-Only Data & Supabase Sync:** Fetches live prices/NAVs exclusively from Yahoo Finance, AMFI (`api.mfapi.in`), and optional Finnhub / Alpha Vantage keys (no simulated prices), with server-side persistence in Supabase (`watchlists`, `stock_portfolio_holdings`, `mf_portfolio_holdings`).

## Supabase Setup
Run [`supabase/schema.sql`](./supabase/schema.sql) in your **Supabase Dashboard → SQL Editor** to create and configure:
- `public.watchlists` (seeded with initial watchlists)
- `public.stock_portfolio_holdings` (or automatically migrates legacy `portfolio_holdings`)
- `public.mf_portfolio_holdings`

## Running Locally
1. Copy `.env.example` to `.env` and configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (plus optional `ALPHA_VANTAGE_API_KEY` / `FINNHUB_API_KEY`).
2. Install dependencies & run:
   ```bash
   npm install
   npm run dev
   ```
3. Open `http://localhost:3000`.
