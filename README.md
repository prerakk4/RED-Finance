# RED Finance

A Google Finance–inspired stock market dashboard tailored for the **Indian Stock Market (NSE & BSE)** alongside global markets.

## Screenshots

### Market Dashboard (NIFTY 50, Indices, Market Trends, Named Watchlists & Portfolio Tracker)
![RED Finance Market Dashboard](./docs/dashboard.png)

### Stock Detail View (Interactive Chart, 52-Week Range, Key Statistics & Peers)
![RED Finance Stock Detail](./docs/stock-detail.png)

## Features
- **Indian & Global Market Strip:** NIFTY 50 (`^NSEI`), BSE SENSEX (`^BSESN`), NIFTY Bank (`^NSEBANK`), NIFTY IT (`^CNXIT`), plus US, Europe, Asia, Currencies, Crypto, and Futures tabs.
- **Complete NSE Stock & ETF Coverage:** Search and track all **3,010+ NSE securities** (`2,642` equities and `368` ETFs, including `GOLDBEES.NS`, `NIFTYBEES.NS`, `BANKBEES.NS`, `HAL.NS`, `JIOFIN.NS`, and more) with a dedicated **NSE ETFs** tab.
- **Interactive Charts & Stock Detail Pages:** Timeframes (`1D`, `5D`, `1M`, `6M`, `YTD`, `1Y`, `5Y`, `MAX`), crosshair hover readout, 52-week range bar, key statistics, company profile, peers, and live news.
- **Named Watchlists:** Preloaded with **Abhishek** (all Tata Group stocks), **Shubham** (Top 5 Indian Banks by market cap), and **Prerak** (Top 5 Indian IT stocks), plus custom watchlist creation.
- **Portfolio Tracker:** Track INR holdings, average cost, day's gain, and unrealized P&L in `localStorage`.
- **Live Market Data:** Fetches live quotes, intraday/historical charts, and news from Yahoo Finance with optional `ALPHA_VANTAGE_API_KEY` / `FINNHUB_API_KEY` support.

## Running Locally
1. Copy `.env.example` to `.env` and optionally add `ALPHA_VANTAGE_API_KEY`, `FINNHUB_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. *(Optional — Supabase Persistence)* Run [supabase/schema.sql](./supabase/schema.sql) once in your **Supabase Dashboard → SQL Editor** to create and seed the `watchlists` and `portfolio_holdings` tables.
3. Install dependencies & run:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000`.
