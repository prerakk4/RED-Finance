'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from './FinanceContext';
import type { QuoteSummary } from '@/lib/types';
import { formatPercent, formatPrice, formatSignedChange } from '@/lib/format';
import { PriceBadge } from './PriceBadge';

interface PortfolioCardProps {
  quotesBySymbol: Record<string, QuoteSummary>;
  onRefreshNeeded?: () => void;
}

export function PortfolioCard({ quotesBySymbol, onRefreshNeeded }: PortfolioCardProps) {
  const { portfolio, addHolding, removeHolding } = useFinance();
  const [showForm, setShowForm] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [shares, setShares] = useState('');
  const [avgCost, setAvgCost] = useState('');

  const summary = useMemo(() => {
    let totalValue = 0;
    let totalCost = 0;
    let dayChange = 0;

    const rows = portfolio.map((lot) => {
      const quote = quotesBySymbol[lot.symbol];
      const currentPrice = quote?.price ?? lot.avgCost;
      const marketValue = currentPrice * lot.shares;
      const costBasis = lot.avgCost * lot.shares;
      const gain = marketValue - costBasis;
      const gainPct = costBasis > 0 ? (gain / costBasis) * 100 : 0;
      const lotDayChange = (quote?.change ?? 0) * lot.shares;

      totalValue += marketValue;
      totalCost += costBasis;
      dayChange += lotDayChange;

      return {
        ...lot,
        quote,
        currentPrice,
        marketValue,
        gain,
        gainPct,
      };
    });

    const totalGain = totalValue - totalCost;
    const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;
    const prevValue = totalValue - dayChange;
    const dayChangePct = prevValue > 0 ? (dayChange / prevValue) * 100 : 0;

    return {
      rows,
      totalValue,
      totalGain,
      totalGainPct,
      dayChange,
      dayChangePct,
    };
  }, [portfolio, quotesBySymbol]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let sym = symbol.trim().toUpperCase();
    const sh = Number(shares);
    const cost = Number(avgCost);
    if (!sym || !Number.isFinite(sh) || sh <= 0 || !Number.isFinite(cost) || cost <= 0) return;
    if (!sym.includes('.') && !sym.startsWith('^') && !sym.includes('=')) {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(sym)}`);
        if (res.ok) {
          const data = (await res.json()) as { results?: Array<{ symbol: string }> };
          const exact = data.results?.find(
            (r) => r.symbol === sym || r.symbol === `${sym}.NS`
          );
          if (exact) sym = exact.symbol;
        }
      } catch {
        // Fallback
      }
    }
    addHolding(sym, sh, cost);
    setSymbol('');
    setShares('');
    setAvgCost('');
    setShowForm(false);
    onRefreshNeeded?.();
  };

  return (
    <section
      id="portfolio"
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#1a73e8]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Portfolio Tracker</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] transition-colors"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Cancel' : 'Add position'}
        </button>
      </div>

      {/* Portfolio Totals */}
      <div className="mb-3 rounded-xl bg-[var(--bg-subtle)]/70 p-3.5 border border-[var(--border-hairline)]/70">
        <div className="text-xs font-medium text-[var(--text-secondary)]">Total Portfolio Value</div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {formatPrice(summary.totalValue)}
          </span>
          <PriceBadge changePercent={summary.totalGainPct} size="sm" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs tabular-nums">
          <div>
            <span className="text-[var(--text-secondary)]">Day&apos;s gain: </span>
            <span
              className={`font-semibold ${
                summary.dayChange >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
              }`}
            >
              {formatSignedChange(summary.dayChange)} ({formatPercent(summary.dayChangePct)})
            </span>
          </div>
          <div className="text-right">
            <span className="text-[var(--text-secondary)]">Total: </span>
            <span
              className={`font-semibold ${
                summary.totalGain >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
              }`}
            >
              {formatSignedChange(summary.totalGain)}
            </span>
          </div>
        </div>
      </div>

      {/* Add Holding Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-3 space-y-2 rounded-xl border border-[var(--accent-blue)]/40 bg-[#e8f0fe]/25 dark:bg-[#1a73e8]/10 p-3"
        >
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="Ticker (e.g. TCS.NS)"
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <input
              type="number"
              step="any"
              min="0.0001"
              value={shares}
              onChange={(e) => setShares(e.target.value)}
              placeholder="Shares"
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <input
              type="number"
              step="any"
              min="0.01"
              value={avgCost}
              onChange={(e) => setAvgCost(e.target.value)}
              placeholder="Avg ₹"
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#1a73e8] py-1.5 text-xs font-semibold text-white hover:bg-[#1557b0] transition-colors"
          >
            Save Position
          </button>
        </form>
      )}

      {/* Holdings List */}
      {summary.rows.length === 0 ? (
        <p className="py-5 text-center text-xs text-[var(--text-secondary)]">
          Your portfolio is empty. Click &ldquo;Add position&rdquo; to track holdings.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {summary.rows.map((row) => {
            const isGain = row.gain >= 0;
            return (
              <div
                key={row.id}
                className="group flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
              >
                <Link href={`/quote/${encodeURIComponent(row.symbol)}`} className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)]">
                    {row.symbol}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                    {row.shares} sh @ {formatPrice(row.avgCost, row.quote?.currency ?? 'INR')}
                  </div>
                </Link>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {formatPrice(row.marketValue, row.quote?.currency ?? 'INR')}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                      }`}
                    >
                      {formatSignedChange(row.gain, row.quote?.currency ?? 'INR')} ({formatPercent(row.gainPct)})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeHolding(row.id)}
                    aria-label={`Delete ${row.symbol} holding`}
                    className="rounded-lg p-1 text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 hover:bg-[var(--loss-bg)] hover:text-[var(--loss-text)] transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
