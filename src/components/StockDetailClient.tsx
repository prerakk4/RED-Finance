'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  ExternalLink,
  Globe,
  Plus,
  Star,
  Users,
} from 'lucide-react';
import type { QuoteSummary, StockDetailResponse, Timeframe } from '@/lib/types';
import { useFinance } from './FinanceContext';
import { StockChart } from './StockChart';
import { PriceBadge } from './PriceBadge';
import { NewsSection } from './NewsSection';
import { WatchlistCard } from './WatchlistCard';
import { formatCompactNumber, formatPercent, formatPrice, formatSignedChange } from '@/lib/format';

interface StockDetailClientProps {
  initialDetail: StockDetailResponse;
}

export function StockDetailClient({ initialDetail }: StockDetailClientProps) {
  const {
    allWatchlistSymbols,
    activeWatchlist,
    isInWatchlist,
    toggleWatchlist,
    addHolding,
    addMfHolding,
    autoRefresh,
  } = useFinance();

  const [detail, setDetail] = useState<StockDetailResponse>(initialDetail);
  const [timeframe, setTimeframe] = useState<Timeframe>(initialDetail.timeframe);
  const [loadingChart, setLoadingChart] = useState(false);
  const [showAddLot, setShowAddLot] = useState(false);
  const [sharesInput, setSharesInput] = useState('10');
  const [costInput, setCostInput] = useState(String(initialDetail.quote.price));
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [watchlistQuotes, setWatchlistQuotes] = useState<Record<string, QuoteSummary>>({});

  const fetchDetail = useCallback(
    async (tf: Timeframe, showSpinner = true) => {
      if (showSpinner) setLoadingChart(true);
      try {
        const res = await fetch(
          `/api/quote/${encodeURIComponent(initialDetail.quote.symbol)}?timeframe=${tf}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as StockDetailResponse;
        setDetail(data);
      } catch {
        // Ignore
      } finally {
        if (showSpinner) setLoadingChart(false);
      }
    },
    [initialDetail.quote.symbol]
  );

  const fetchWatchlistQuotes = useCallback(async () => {
    if (allWatchlistSymbols.length === 0) return;
    try {
      const res = await fetch(
        `/api/market?symbols=${encodeURIComponent(allWatchlistSymbols.join(','))}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { quotes: QuoteSummary[] };
      const map: Record<string, QuoteSummary> = {};
      for (const q of data.quotes ?? []) {
        map[q.symbol] = q;
      }
      setWatchlistQuotes(map);
    } catch {
      // Ignore
    }
  }, [allWatchlistSymbols]);

  useEffect(() => {
    fetchWatchlistQuotes();
  }, [fetchWatchlistQuotes]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchDetail(timeframe, false);
      fetchWatchlistQuotes();
    }, 10_000);
    return () => clearInterval(id);
  }, [autoRefresh, timeframe, fetchDetail, fetchWatchlistQuotes]);

  const handleTimeframeChange = (tf: Timeframe) => {
    setTimeframe(tf);
    fetchDetail(tf, true);
  };

  const handleAddToPortfolio = (e: React.FormEvent) => {
    e.preventDefault();
    const sh = Number(sharesInput);
    const cost = Number(costInput);
    if (
      !Number.isFinite(sh) ||
      sh <= 0 ||
      (!isMutualFund && !Number.isInteger(sh)) ||
      !Number.isFinite(cost) ||
      cost <= 0
    ) {
      return;
    }
    if (isMutualFund) {
      addMfHolding(detail.quote.symbol, sh, cost);
    } else {
      addHolding(detail.quote.symbol, sh, cost);
    }
    setShowAddLot(false);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
  };

  const q = detail.quote;
  const isIndex = q.assetType === 'index';
  const isMutualFund = q.assetType === 'mutualfund';
  const isGain = q.changePercent >= 0;
  const watched = isInWatchlist(q.symbol);

  const quotesBySymbol = useMemo(() => {
    const map: Record<string, QuoteSummary> = { ...watchlistQuotes };
    map[q.symbol] = q;
    for (const p of detail.peers) {
      map[p.symbol] = p;
    }
    return map;
  }, [watchlistQuotes, q, detail.peers]);

  // Position within 52W range (0-100%)
  const yearRangeSpan = q.yearHigh - q.yearLow;
  const yearProgress =
    yearRangeSpan > 0
      ? Math.max(0, Math.min(100, ((q.price - q.yearLow) / yearRangeSpan) * 100))
      : 50;

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Markets
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="uppercase">{isMutualFund ? 'MUTUAL FUND' : q.assetType}</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[var(--text-primary)]">{q.symbol}</span>
        </nav>

        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          Source: {q.source.replace('live-', '').toUpperCase()} · Market {q.marketState}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Main Detail Column (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Price Header + Main Chart */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                    {q.name}
                  </h1>
                  <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                    {q.exchange}: {q.symbol}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-3 tabular-nums">
                  <span className="text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                    {formatPrice(q.price, q.currency, isIndex)}
                  </span>
                  <PriceBadge changePercent={q.changePercent} size="md" />
                  <span
                    className={`text-base font-semibold ${
                      isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                    }`}
                  >
                    {formatSignedChange(q.change, q.currency, isIndex)} today
                  </span>
                </div>

                {q.afterHoursPrice !== undefined &&
                  q.afterHoursChange !== undefined &&
                  q.afterHoursChangePercent !== undefined && (
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span className="font-medium">After hours:</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatPrice(q.afterHoursPrice, q.currency)}
                      </span>
                      <span
                        className={
                          q.afterHoursChange >= 0
                            ? 'text-[var(--gain-text)]'
                            : 'text-[var(--loss-text)]'
                        }
                      >
                        {formatSignedChange(q.afterHoursChange, q.currency)} (
                        {formatPercent(q.afterHoursChangePercent)})
                      </span>
                    </div>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleWatchlist(q.symbol)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    watched
                      ? 'border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <Star className={`h-4 w-4 ${watched ? 'fill-amber-400 text-amber-500' : ''}`} />
                  {watched ? `In ${activeWatchlist.name}` : `Add to ${activeWatchlist.name}`}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCostInput(String(q.price));
                    setShowAddLot((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1557b0] transition-colors"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" />
                      {isMutualFund ? 'Added to MF Portfolio' : 'Added to Stock Portfolio'}
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      {isMutualFund ? 'Add to MF Portfolio' : 'Add to Stock Portfolio'}
                    </>
                  )}
                </button>
              </div>
            </div>

            {showAddLot && (
              <form
                onSubmit={handleAddToPortfolio}
                className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--accent-blue)]/40 bg-[#e8f0fe]/30 dark:bg-[#1a73e8]/10 p-3.5"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                    {isMutualFund ? 'Units' : 'Shares'}
                  </label>
                  <input
                    type="number"
                    step={isMutualFund ? 'any' : '1'}
                    min={isMutualFund ? '0.0001' : '1'}
                    inputMode={isMutualFund ? 'decimal' : 'numeric'}
                    value={sharesInput}
                    onChange={(e) => setSharesInput(e.target.value)}
                    className="w-28 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                    {isMutualFund ? `Avg NAV (${q.currency})` : `Avg Cost (${q.currency})`}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={costInput}
                    onChange={(e) => setCostInput(e.target.value)}
                    className="w-32 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a73e8] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1557b0]"
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  Save Lot
                </button>
              </form>
            )}

            <StockChart
              points={detail.chart}
              timeframe={timeframe}
              onTimeframeChange={handleTimeframeChange}
              previousClose={q.previousClose}
              currency={q.currency}
              isIndex={isIndex}
              loading={loadingChart}
              height={320}
            />
          </section>

          {/* Key Statistics & 52-Week Range */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
              Key Statistics
            </h2>

            {/* 52W Range Bar */}
            <div className="mb-5 rounded-xl bg-[var(--bg-subtle)]/60 p-3.5 border border-[var(--border-hairline)]/70">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-secondary)]">52-Week Range</span>
                <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatPrice(q.yearLow, q.currency, isIndex)} –{' '}
                  {formatPrice(q.yearHigh, q.currency, isIndex)}
                </span>
              </div>
              <div className="relative h-2 w-full rounded-full bg-[var(--border-hairline)]">
                <div
                  className="h-2 rounded-full bg-[#1a73e8]"
                  style={{ width: `${yearProgress}%` }}
                />
                <div
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--bg-surface)] bg-[#1a73e8] shadow"
                  style={{ left: `${yearProgress}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 tabular-nums text-sm">
              <StatCell
                label={isMutualFund ? 'Previous NAV' : 'Previous Close'}
                value={formatPrice(q.previousClose, q.currency, isIndex)}
              />
              <StatCell
                label={isMutualFund ? 'Latest NAV' : 'Open'}
                value={formatPrice(isMutualFund ? q.price : q.open, q.currency, isIndex)}
              />
              {isMutualFund ? (
                <>
                  <StatCell label="AMC / Fund House" value={q.industry} />
                  <StatCell label="Scheme Category" value={q.sector} />
                </>
              ) : (
                <>
                  <StatCell
                    label="Day Range"
                    value={`${formatPrice(q.dayLow, q.currency, isIndex)} - ${formatPrice(
                      q.dayHigh,
                      q.currency,
                      isIndex
                    )}`}
                  />
                  <StatCell
                    label="Market Cap"
                    value={formatCompactNumber(q.marketCap, q.currency)}
                  />
                  <StatCell
                    label="Volume"
                    value={q.volume ? formatCompactNumber(q.volume) : '—'}
                  />
                  <StatCell
                    label="Avg Volume"
                    value={q.avgVolume ? formatCompactNumber(q.avgVolume) : '—'}
                  />
                  <StatCell
                    label="P/E Ratio"
                    value={q.peRatio !== null ? q.peRatio.toFixed(2) : '—'}
                  />
                  <StatCell
                    label="EPS (TTM)"
                    value={q.eps !== null ? formatPrice(q.eps, q.currency) : '—'}
                  />
                  <StatCell
                    label="Dividend Yield"
                    value={q.dividendYield !== null ? `${q.dividendYield.toFixed(2)}%` : '—'}
                  />
                  <StatCell label="Beta (5Y)" value={q.beta !== null ? q.beta.toFixed(2) : '—'} />
                </>
              )}
              <StatCell label={isMutualFund ? 'Registry' : 'Primary Exchange'} value={q.exchange} />
              <StatCell label="Currency" value={q.currency} />
            </div>
          </section>

          {/* Compare With Peers */}
          {detail.peers.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
              <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">
                Compare with Peers
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {detail.peers.map((peer) => (
                  <Link
                    key={peer.symbol}
                    href={`/quote/${encodeURIComponent(peer.symbol)}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] p-3 hover:border-[var(--accent-blue)] hover:bg-[var(--bg-subtle)]/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        {peer.symbol}
                      </div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {peer.name}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {formatPrice(peer.price, peer.currency, peer.assetType === 'index')}
                      </span>
                      <PriceBadge changePercent={peer.changePercent} size="sm" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Related News */}
          <NewsSection news={detail.news} title={`${q.symbol} News`} />
        </div>

        {/* Right Sidebar (4 cols) */}
        <aside className="space-y-5 lg:col-span-4">
          {/* About Card */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="mb-2.5 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#1a73e8]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">About</h2>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {q.description}
            </p>

            <dl className="mt-4 divide-y divide-[var(--border-hairline)] text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-[var(--text-secondary)]">
                  {isMutualFund ? 'Scheme Type' : 'CEO / Lead'}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] text-right">{q.ceo}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[var(--text-secondary)]">
                  {isMutualFund ? 'Category' : 'Sector'}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] text-right">{q.sector}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[var(--text-secondary)]">
                  {isMutualFund ? 'Fund House' : 'Industry'}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] text-right">{q.industry}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[var(--text-secondary)]">Headquarters</dt>
                <dd className="font-medium text-[var(--text-primary)] text-right">
                  {q.headquarters}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[var(--text-secondary)]">
                  {isMutualFund ? 'NAV Updated' : 'Founded'}
                </dt>
                <dd className="font-medium text-[var(--text-primary)] text-right">{q.founded}</dd>
              </div>
              {q.employees !== null && (
                <div className="flex justify-between py-2">
                  <dt className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5" />
                    Employees
                  </dt>
                  <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                    {q.employees.toLocaleString('en-US')}
                  </dd>
                </div>
              )}
              <div className="flex justify-between py-2">
                <dt className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                  <Globe className="h-3.5 w-3.5" />
                  Website
                </dt>
                <dd>
                  <a
                    href={q.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#1a73e8] hover:underline"
                  >
                    Visit
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </dd>
              </div>
            </dl>
          </section>

          <WatchlistCard
            quotesBySymbol={quotesBySymbol}
            onRefreshNeeded={fetchWatchlistQuotes}
          />
        </aside>
      </div>
    </div>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[var(--border-hairline)]/60 pb-2">
      <div className="text-xs text-[var(--text-secondary)]">{label}</div>
      <div className="mt-0.5 font-semibold text-[var(--text-primary)]">{value}</div>
    </div>
  );
}
