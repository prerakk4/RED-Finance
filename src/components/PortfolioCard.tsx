'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Briefcase, PieChart, Plus, Trash2, Wallet, X } from 'lucide-react';
import { useFinance } from './FinanceContext';
import type { QuoteSummary, SearchResultItem } from '@/lib/types';
import { formatPercent, formatPrice, formatSignedChange } from '@/lib/format';
import { resolveInputSymbol } from '@/lib/symbol-search';
import { PriceBadge } from './PriceBadge';

interface PortfolioCardProps {
  quotesBySymbol: Record<string, QuoteSummary>;
  onRefreshNeeded?: () => void;
}

interface NormalizedHolding {
  id: string;
  symbol: string;
  quantity: number;
  avgPrice: number;
}

interface TrackerPanelProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  addLabel: string;
  submitLabel: string;
  symbolPlaceholder: string;
  qtyPlaceholder: string;
  costPlaceholder: string;
  qtyUnitSuffix: string;
  emptyMessage: string;
  mode: 'stock' | 'mf';
  holdings: NormalizedHolding[];
  quotesBySymbol: Record<string, QuoteSummary>;
  onAdd: (symbol: string, quantity: number, avgPrice: number) => void;
  onRemove: (id: string) => void;
  onRefreshNeeded?: () => void;
}

function computePortfolioSummary(
  holdings: NormalizedHolding[],
  quotesBySymbol: Record<string, QuoteSummary>
) {
  let totalValue = 0;
  let totalCost = 0;
  let dayChange = 0;

  const rows = holdings.map((lot) => {
    const quote = quotesBySymbol[lot.symbol];
    const currentPrice = quote?.price ?? lot.avgPrice;
    const marketValue = currentPrice * lot.quantity;
    const costBasis = lot.avgPrice * lot.quantity;
    const gain = marketValue - costBasis;
    const gainPct = costBasis > 0 ? (gain / costBasis) * 100 : 0;
    const lotDayChange = (quote?.change ?? 0) * lot.quantity;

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
    totalCost,
    totalGain,
    totalGainPct,
    dayChange,
    dayChangePct,
  };
}

function PortfolioTrackerPanel({
  id,
  title,
  icon,
  addLabel,
  submitLabel,
  symbolPlaceholder,
  qtyPlaceholder,
  costPlaceholder,
  qtyUnitSuffix,
  emptyMessage,
  mode,
  holdings,
  quotesBySymbol,
  onAdd,
  onRemove,
  onRefreshNeeded,
}: TrackerPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState('');
  const [avgPrice, setAvgPrice] = useState('');
  const [suggestions, setSuggestions] = useState<SearchResultItem[]>([]);

  useEffect(() => {
    if (mode !== 'mf' || !showForm) {
      setSuggestions([]);
      return;
    }
    const q = symbol.trim();
    if (q.length < 2 || /^MF-\d{5,7}$/i.test(q)) {
      setSuggestions([]);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { results?: SearchResultItem[] };
        if (!active) return;
        setSuggestions((data.results ?? []).filter((r) => r.assetType === 'mutualfund').slice(0, 6));
      } catch {
        // Ignore transient search errors
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [symbol, mode, showForm]);

  const summary = useMemo(
    () => computePortfolioSummary(holdings, quotesBySymbol),
    [holdings, quotesBySymbol]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const cost = Number(avgPrice);
    if (
      !symbol.trim() ||
      !Number.isFinite(qty) ||
      qty <= 0 ||
      (mode === 'stock' && !Number.isInteger(qty)) ||
      !Number.isFinite(cost) ||
      cost <= 0
    ) {
      return;
    }
    const sym = await resolveInputSymbol(symbol, mode);
    if (!sym) return;
    if (mode === 'stock' && /^MF-\d+/i.test(sym)) return;
    if (mode === 'mf' && !/^MF-\d+/i.test(sym)) return;

    onAdd(sym, qty, cost);
    setSymbol('');
    setQuantity('');
    setAvgPrice('');
    setSuggestions([]);
    setShowForm(false);
    onRefreshNeeded?.();
  };

  return (
    <section
      id={id}
      className="scroll-mt-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] transition-colors"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Cancel' : addLabel}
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
          <div className="relative grid grid-cols-3 gap-2">
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder={symbolPlaceholder}
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <input
              type="number"
              step={mode === 'stock' ? '1' : 'any'}
              min={mode === 'stock' ? '1' : '0.0001'}
              inputMode={mode === 'stock' ? 'numeric' : 'decimal'}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={qtyPlaceholder}
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <input
              type="number"
              step="any"
              min="0.01"
              value={avgPrice}
              onChange={(e) => setAvgPrice(e.target.value)}
              placeholder={costPlaceholder}
              required
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
          </div>

          {suggestions.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
              {suggestions.map((item) => (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => {
                    setSymbol(item.symbol);
                    setSuggestions([]);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-subtle)]"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]">{item.name}</span>
                  <span className="shrink-0 font-semibold text-[#1a73e8]">{item.symbol}</span>
                </button>
              ))}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#1a73e8] py-1.5 text-xs font-semibold text-white hover:bg-[#1557b0] transition-colors"
          >
            {submitLabel}
          </button>
        </form>
      )}

      {/* Holdings List */}
      {summary.rows.length === 0 ? (
        <p className="py-5 text-center text-xs text-[var(--text-secondary)]">{emptyMessage}</p>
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
                  <div className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)]">
                    {mode === 'mf' && row.quote?.name ? row.quote.name : row.symbol}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                    {row.quantity} {qtyUnitSuffix} @ {formatPrice(row.avgPrice, row.quote?.currency ?? 'INR')}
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
                      {formatSignedChange(row.gain, row.quote?.currency ?? 'INR')} (
                      {formatPercent(row.gainPct)})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(row.id)}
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

export function PortfolioCard({ quotesBySymbol, onRefreshNeeded }: PortfolioCardProps) {
  const { portfolio, addHolding, removeHolding } = useFinance();
  const holdings = useMemo(
    () =>
      portfolio.map((lot) => ({
        id: lot.id,
        symbol: lot.symbol,
        quantity: lot.shares,
        avgPrice: lot.avgCost,
      })),
    [portfolio]
  );

  return (
    <PortfolioTrackerPanel
      id="stock-portfolio"
      title="Stock Portfolio"
      icon={<Briefcase className="h-4 w-4 text-[#1a73e8]" />}
      addLabel="Add position"
      submitLabel="Save Position"
      symbolPlaceholder="Ticker (e.g. TCS.NS)"
      qtyPlaceholder="Shares"
      costPlaceholder="Avg ₹"
      qtyUnitSuffix="sh"
      emptyMessage='Your stock portfolio is empty. Click "Add position" to track holdings.'
      mode="stock"
      holdings={holdings}
      quotesBySymbol={quotesBySymbol}
      onAdd={addHolding}
      onRemove={removeHolding}
      onRefreshNeeded={onRefreshNeeded}
    />
  );
}

export function MfPortfolioCard({ quotesBySymbol, onRefreshNeeded }: PortfolioCardProps) {
  const { mfPortfolio, addMfHolding, removeMfHolding } = useFinance();
  const holdings = useMemo(
    () =>
      mfPortfolio.map((lot) => ({
        id: lot.id,
        symbol: lot.symbol,
        quantity: lot.units,
        avgPrice: lot.avgNav,
      })),
    [mfPortfolio]
  );

  return (
    <PortfolioTrackerPanel
      id="mf-portfolio"
      title="MF Portfolio"
      icon={<PieChart className="h-4 w-4 text-[#1a73e8]" />}
      addLabel="Add fund"
      submitLabel="Save Fund"
      symbolPlaceholder="Fund / AMFI code"
      qtyPlaceholder="Units"
      costPlaceholder="Avg NAV ₹"
      qtyUnitSuffix="units"
      emptyMessage='Your mutual fund portfolio is empty. Click "Add fund" to track SIP/lumpsum units.'
      mode="mf"
      holdings={holdings}
      quotesBySymbol={quotesBySymbol}
      onAdd={addMfHolding}
      onRemove={removeMfHolding}
      onRefreshNeeded={onRefreshNeeded}
    />
  );
}

export function TotalPortfolioCard({
  quotesBySymbol,
}: {
  quotesBySymbol: Record<string, QuoteSummary>;
}) {
  const { portfolio, mfPortfolio } = useFinance();

  const totals = useMemo(() => {
    const stockSummary = computePortfolioSummary(
      portfolio.map((lot) => ({
        id: lot.id,
        symbol: lot.symbol,
        quantity: lot.shares,
        avgPrice: lot.avgCost,
      })),
      quotesBySymbol
    );
    const mfSummary = computePortfolioSummary(
      mfPortfolio.map((lot) => ({
        id: lot.id,
        symbol: lot.symbol,
        quantity: lot.units,
        avgPrice: lot.avgNav,
      })),
      quotesBySymbol
    );

    const totalValue = stockSummary.totalValue + mfSummary.totalValue;
    const totalCost = stockSummary.totalCost + mfSummary.totalCost;
    const totalGain = totalValue - totalCost;
    const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;
    const dayChange = stockSummary.dayChange + mfSummary.dayChange;
    const prevValue = totalValue - dayChange;
    const dayChangePct = prevValue > 0 ? (dayChange / prevValue) * 100 : 0;

    const stockSharePct = totalValue > 0 ? (stockSummary.totalValue / totalValue) * 100 : 0;
    const mfSharePct = totalValue > 0 ? (mfSummary.totalValue / totalValue) * 100 : 0;

    return {
      stockValue: stockSummary.totalValue,
      mfValue: mfSummary.totalValue,
      stockSharePct,
      mfSharePct,
      totalValue,
      totalCost,
      totalGain,
      totalGainPct,
      dayChange,
      dayChangePct,
    };
  }, [portfolio, mfPortfolio, quotesBySymbol]);

  return (
    <section
      id="total-portfolio"
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-[#1a73e8]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Total Portfolio Amount
          </h2>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--bg-subtle)]/70 p-3.5 border border-[var(--border-hairline)]/70">
        <div className="text-xs font-medium text-[var(--text-secondary)]">
          Combined Stocks + Mutual Funds
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {formatPrice(totals.totalValue)}
          </span>
          <PriceBadge changePercent={totals.totalGainPct} size="sm" />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-xs tabular-nums">
          <div>
            <div className="text-[var(--text-secondary)]">
              Stocks ({totals.stockSharePct.toFixed(1)}%)
            </div>
            <div className="font-semibold text-[var(--text-primary)]">
              {formatPrice(totals.stockValue)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[var(--text-secondary)]">
              Mutual Funds ({totals.mfSharePct.toFixed(1)}%)
            </div>
            <div className="font-semibold text-[var(--text-primary)]">
              {formatPrice(totals.mfValue)}
            </div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs tabular-nums">
          <div>
            <span className="text-[var(--text-secondary)]">Day&apos;s gain: </span>
            <span
              className={`font-semibold ${
                totals.dayChange >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
              }`}
            >
              {formatSignedChange(totals.dayChange)} ({formatPercent(totals.dayChangePct)})
            </span>
          </div>
          <div className="text-right">
            <span className="text-[var(--text-secondary)]">Total: </span>
            <span
              className={`font-semibold ${
                totals.totalGain >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
              }`}
            >
              {formatSignedChange(totals.totalGain)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
