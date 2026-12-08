'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Flame, Layers, PieChart, Star, TrendingDown, TrendingUp } from 'lucide-react';
import type { QuoteSummary } from '@/lib/types';
import { formatCompactNumber, formatPrice, formatSignedChange } from '@/lib/format';
import { PriceBadge } from './PriceBadge';
import { useFinance } from './FinanceContext';

type MoverTab = 'active' | 'gainers' | 'losers' | 'etfs' | 'mutualfunds';

interface MoversSectionProps {
  mostActive: QuoteSummary[];
  gainers: QuoteSummary[];
  losers: QuoteSummary[];
  etfs: QuoteSummary[];
  mutualFunds: QuoteSummary[];
}

export function MoversSection({
  mostActive,
  gainers,
  losers,
  etfs,
  mutualFunds,
}: MoversSectionProps) {
  const [tab, setTab] = useState<MoverTab>('active');
  const { isInWatchlist, toggleWatchlist } = useFinance();

  const list =
    tab === 'active'
      ? mostActive
      : tab === 'gainers'
      ? gainers
      : tab === 'losers'
      ? losers
      : tab === 'etfs'
      ? etfs
      : mutualFunds;

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Market Trends</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Stocks, ETFs &amp; Mutual Funds — search 3,010+ NSE securities &amp; 38,000+ AMFI funds above
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-full bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'active'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Most Active
          </button>
          <button
            type="button"
            onClick={() => setTab('gainers')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'gainers'
                ? 'bg-[var(--bg-surface)] text-[var(--gain-text)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Gainers
          </button>
          <button
            type="button"
            onClick={() => setTab('losers')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'losers'
                ? 'bg-[var(--bg-surface)] text-[var(--loss-text)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <TrendingDown className="h-3.5 w-3.5" />
            Losers
          </button>
          <button
            type="button"
            onClick={() => setTab('etfs')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'etfs'
                ? 'bg-[var(--bg-surface)] text-[#1a73e8] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            NSE ETFs
          </button>
          <button
            type="button"
            onClick={() => setTab('mutualfunds')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'mutualfunds'
                ? 'bg-[var(--bg-surface)] text-[#1a73e8] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <PieChart className="h-3.5 w-3.5" />
            Mutual Funds
          </button>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-hairline)]">
        {list.map((q) => {
          const watched = isInWatchlist(q.symbol);
          const isGain = q.changePercent >= 0;
          return (
            <div
              key={q.symbol}
              className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 hover:bg-[var(--bg-subtle)]/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <Link
                href={`/quote/${encodeURIComponent(q.symbol)}`}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <span className="inline-flex min-w-[68px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-xs font-bold text-[var(--text-primary)]">
                  {q.symbol}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {q.name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {q.assetType === 'mutualfund' ? (
                      <>
                        {q.exchange} · {q.industry}
                      </>
                    ) : (
                      <>
                        {q.exchange} · Vol {formatCompactNumber(q.volume)}
                        {q.marketCap ? ` · Cap ${formatCompactNumber(q.marketCap, q.currency)}` : ''}
                      </>
                    )}
                  </div>
                </div>
              </Link>

              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <div className="text-right">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {formatPrice(q.price, q.currency)}
                  </div>
                  <div
                    className={`text-xs font-medium ${
                      isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                    }`}
                  >
                    {formatSignedChange(q.change, q.currency)}
                  </div>
                </div>

                <PriceBadge changePercent={q.changePercent} size="sm" />

                <button
                  type="button"
                  onClick={() => toggleWatchlist(q.symbol)}
                  aria-label={watched ? `Remove ${q.symbol} from watchlist` : `Add ${q.symbol} to watchlist`}
                  className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <Star
                    className={`h-4 w-4 ${
                      watched ? 'fill-amber-400 text-amber-500' : 'text-[var(--text-secondary)]'
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
