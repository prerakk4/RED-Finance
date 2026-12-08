'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Info, Star } from 'lucide-react';
import type {
  MarketOverviewResponse,
  QuoteSummary,
  StockDetailResponse,
  Timeframe,
} from '@/lib/types';
import { useFinance } from './FinanceContext';
import { MarketStrip } from './MarketStrip';
import { StockChart } from './StockChart';
import { MoversSection } from './MoversSection';
import { NewsSection } from './NewsSection';
import { WatchlistCard } from './WatchlistCard';
import { PortfolioCard } from './PortfolioCard';
import { PriceBadge } from './PriceBadge';
import { formatCompactNumber, formatPrice, formatSignedChange } from '@/lib/format';

const QUICK_SPOTLIGHT = [
  { symbol: '^NSEI', label: 'NIFTY 50' },
  { symbol: '^BSESN', label: 'SENSEX' },
  { symbol: 'RELIANCE.NS', label: 'RELIANCE' },
  { symbol: 'TCS.NS', label: 'TCS' },
  { symbol: 'HDFCBANK.NS', label: 'HDFCBANK' },
  { symbol: 'INFY.NS', label: 'INFY' },
  { symbol: 'TATAMOTORS.NS', label: 'TATAMOTORS' },
  { symbol: 'ZOMATO.NS', label: 'ZOMATO' },
];

interface DashboardClientProps {
  initialOverview: MarketOverviewResponse;
  initialSpotlight: StockDetailResponse;
}

export function DashboardClient({
  initialOverview,
  initialSpotlight,
}: DashboardClientProps) {
  const { allWatchlistSymbols, portfolio, dataMode, autoRefresh, isInWatchlist, toggleWatchlist } =
    useFinance();

  const [overview, setOverview] = useState<MarketOverviewResponse>(initialOverview);
  const [spotlightSymbol, setSpotlightSymbol] = useState(initialSpotlight.quote.symbol);
  const [timeframe, setTimeframe] = useState<Timeframe>('1D');
  const [spotlight, setSpotlight] = useState<StockDetailResponse>(initialSpotlight);
  const [chartLoading, setChartLoading] = useState(false);
  const [extraQuotes, setExtraQuotes] = useState<Record<string, QuoteSummary>>({});

  const quotesBySymbol = useMemo(() => {
    const map: Record<string, QuoteSummary> = { ...extraQuotes };
    for (const q of [
      ...overview.featuredQuotes,
      ...overview.mostActive,
      ...overview.gainers,
      ...overview.losers,
    ]) {
      map[q.symbol] = q;
    }
    map[spotlight.quote.symbol] = spotlight.quote;
    return map;
  }, [overview, spotlight, extraQuotes]);

  const fetchExtraSymbols = useCallback(async () => {
    const needed = new Set<string>([...allWatchlistSymbols, ...portfolio.map((p) => p.symbol)]);
    const list = Array.from(needed);
    if (list.length === 0) return;
    try {
      const res = await fetch(
        `/api/market?symbols=${encodeURIComponent(list.join(','))}&mode=${dataMode}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { quotes: QuoteSummary[] };
      const next: Record<string, QuoteSummary> = {};
      for (const q of data.quotes ?? []) {
        next[q.symbol] = q;
      }
      setExtraQuotes((prev) => ({ ...prev, ...next }));
    } catch {
      // Ignore transient refresh failure
    }
  }, [allWatchlistSymbols, portfolio, dataMode]);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch(`/api/market?mode=${dataMode}`);
      if (!res.ok) return;
      const data = (await res.json()) as MarketOverviewResponse;
      setOverview(data);
    } catch {
      // Ignore
    }
  }, [dataMode]);

  const fetchSpotlight = useCallback(
    async (sym: string, tf: Timeframe, showSpinner = true) => {
      if (showSpinner) setChartLoading(true);
      try {
        const res = await fetch(
          `/api/quote/${encodeURIComponent(sym)}?timeframe=${tf}&mode=${dataMode}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as StockDetailResponse;
        setSpotlight(data);
      } catch {
        // Ignore
      } finally {
        if (showSpinner) setChartLoading(false);
      }
    },
    [dataMode]
  );

  // Sync extra watchlist / portfolio quotes on change
  useEffect(() => {
    fetchExtraSymbols();
  }, [fetchExtraSymbols]);

  // Reload when dataMode changes
  useEffect(() => {
    fetchOverview();
    fetchSpotlight(spotlightSymbol, timeframe, false);
  }, [dataMode, fetchOverview, fetchSpotlight, spotlightSymbol, timeframe]);

  // 10s Live polling when enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchOverview();
      fetchExtraSymbols();
      fetchSpotlight(spotlightSymbol, timeframe, false);
    }, 10_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchOverview, fetchExtraSymbols, fetchSpotlight, spotlightSymbol, timeframe]);

  const handleSelectSpotlight = (sym: string) => {
    setSpotlightSymbol(sym);
    fetchSpotlight(sym, timeframe, true);
  };

  const handleTimeframeChange = (tf: Timeframe) => {
    setTimeframe(tf);
    fetchSpotlight(spotlightSymbol, tf, true);
  };

  const spotQuote = spotlight.quote;
  const spotIsGain = spotQuote.changePercent >= 0;
  const spotIsIndex = spotQuote.assetType === 'index';
  const watched = isInWatchlist(spotQuote.symbol);

  return (
    <div className="space-y-5">
      {/* Data Source Notice Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 text-[#1a73e8]" />
          <span>
            Market Feed:{' '}
            <strong className="text-[var(--text-primary)]">
              {overview.source === 'simulated'
                ? 'Simulated Market Feed (Fallback)'
                : `Live (${overview.source.replace('live-', '').toUpperCase()})`}
            </strong>
            {overview.source === 'simulated' && !overview.hasLiveApiKey && (
              <span className="hidden sm:inline">
                {' '}
                · Add <code className="rounded bg-[var(--bg-subtle)] px-1">FINNHUB_API_KEY</code> or{' '}
                <code className="rounded bg-[var(--bg-subtle)] px-1">ALPHA_VANTAGE_API_KEY</code> in{' '}
                <code className="rounded bg-[var(--bg-subtle)] px-1">.env</code> for guaranteed live quotes.
              </span>
            )}
          </span>
        </div>
        <div className="tabular-nums">
          Updated {new Date(overview.updatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
        </div>
      </div>

      {/* Top Market Indices Strip */}
      <MarketStrip
        indices={overview.indices}
        activeSymbol={spotlightSymbol}
        onSelectPreview={handleSelectSpotlight}
      />

      {/* Main 2-column Google Finance Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Main Content (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Spotlight Interactive Chart */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_SPOTLIGHT.map((item) => {
                  const active = spotlightSymbol === item.symbol;
                  return (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => handleSelectSpotlight(item.symbol)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#1a73e8] text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <Link
                href={`/quote/${encodeURIComponent(spotQuote.symbol)}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1a73e8] hover:underline"
              >
                Full quote & fundamentals
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-[var(--text-primary)]">
                    {spotQuote.name}
                  </h1>
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                    {spotQuote.exchange}: {spotQuote.symbol}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-3 tabular-nums">
                  <span className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                    {formatPrice(spotQuote.price, spotQuote.currency, spotIsIndex)}
                  </span>
                  <PriceBadge changePercent={spotQuote.changePercent} size="md" />
                  <span
                    className={`text-sm font-semibold ${
                      spotIsGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                    }`}
                  >
                    {formatSignedChange(spotQuote.change, spotQuote.currency, spotIsIndex)} today
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleWatchlist(spotQuote.symbol)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    watched
                      ? 'border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${watched ? 'fill-amber-400 text-amber-500' : ''}`} />
                  {watched ? 'Following' : 'Follow'}
                </button>
              </div>
            </div>

            <StockChart
              points={spotlight.chart}
              timeframe={timeframe}
              onTimeframeChange={handleTimeframeChange}
              previousClose={spotQuote.previousClose}
              currency={spotQuote.currency}
              isIndex={spotIsIndex}
              loading={chartLoading}
            />

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs sm:grid-cols-4 tabular-nums">
              <div>
                <div className="text-[var(--text-secondary)]">Prev Close</div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {formatPrice(spotQuote.previousClose, spotQuote.currency, spotIsIndex)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-secondary)]">Day Range</div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {formatPrice(spotQuote.dayLow, spotQuote.currency, spotIsIndex)} –{' '}
                  {formatPrice(spotQuote.dayHigh, spotQuote.currency, spotIsIndex)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-secondary)]">52W Range</div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {formatPrice(spotQuote.yearLow, spotQuote.currency, spotIsIndex)} –{' '}
                  {formatPrice(spotQuote.yearHigh, spotQuote.currency, spotIsIndex)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-secondary)]">
                  {spotQuote.marketCap ? 'Market Cap' : 'Volume'}
                </div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {spotQuote.marketCap
                    ? formatCompactNumber(spotQuote.marketCap, spotQuote.currency)
                    : formatCompactNumber(spotQuote.volume)}
                </div>
              </div>
            </div>
          </section>

          {/* Market Trends / Movers */}
          <MoversSection
            mostActive={overview.mostActive}
            gainers={overview.gainers}
            losers={overview.losers}
          />

          {/* Financial News */}
          <NewsSection news={overview.news} />
        </div>

        {/* Right Sidebar (4 cols) */}
        <aside className="space-y-5 lg:col-span-4">
          <WatchlistCard quotesBySymbol={quotesBySymbol} onRefreshNeeded={fetchExtraSymbols} />
          <PortfolioCard quotesBySymbol={quotesBySymbol} onRefreshNeeded={fetchExtraSymbols} />
        </aside>
      </div>
    </div>
  );
}
