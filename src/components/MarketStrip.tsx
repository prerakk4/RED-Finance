'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { MarketIndexItem, MarketRegion } from '@/lib/types';
import { formatPercent, formatPrice, formatSignedChange } from '@/lib/format';
import { Sparkline } from './Sparkline';

const REGIONS: MarketRegion[] = ['India', 'US', 'Europe', 'Asia', 'Currencies', 'Crypto', 'Futures'];

interface MarketStripProps {
  indices: MarketIndexItem[];
  activeSymbol?: string;
  onSelectPreview?: (symbol: string) => void;
}

export function MarketStrip({ indices, activeSymbol, onSelectPreview }: MarketStripProps) {
  const [region, setRegion] = useState<MarketRegion>('India');

  const filtered = indices.filter((idx) => idx.region === region);

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Compare Markets
          </span>
          {REGIONS.map((r) => {
            const active = r === region;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#e8f0fe] text-[#1a73e8] dark:bg-[#1a73e8]/20 dark:text-[#8ab4f8]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((item) => {
          const isGain = item.changePercent >= 0;
          const isSelected = activeSymbol === item.symbol;
          return (
            <div
              key={item.symbol}
              className={`group flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                isSelected
                  ? 'border-[var(--accent-blue)] bg-[#e8f0fe]/35 dark:bg-[#1a73e8]/10'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-blue)]/60 hover:bg-[var(--bg-subtle)]/50'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/quote/${encodeURIComponent(item.symbol)}`}
                    className="truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                  >
                    {item.shortName}
                  </Link>
                  {onSelectPreview && (
                    <button
                      type="button"
                      onClick={() => onSelectPreview(item.symbol)}
                      title="Preview chart below"
                      className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] bg-[var(--bg-subtle)] hover:text-[var(--accent-blue)] opacity-80 group-hover:opacity-100"
                    >
                      Chart
                    </button>
                  )}
                </div>
                <div className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatPrice(item.price, item.currency, item.region !== 'Crypto' && item.region !== 'Currencies')}
                </div>
                <div
                  className={`mt-0.5 flex items-center gap-1.5 text-xs font-medium tabular-nums ${
                    isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                  }`}
                >
                  <span>
                    {formatSignedChange(
                      item.change,
                      item.currency,
                      item.region !== 'Crypto' && item.region !== 'Currencies'
                    )}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.2 ${
                      isGain ? 'bg-[var(--gain-bg)]' : 'bg-[var(--loss-bg)]'
                    }`}
                  >
                    {formatPercent(item.changePercent)}
                  </span>
                </div>
              </div>

              <Link href={`/quote/${encodeURIComponent(item.symbol)}`} className="shrink-0">
                <Sparkline data={item.sparkline} isPositive={isGain} width={76} height={32} />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
