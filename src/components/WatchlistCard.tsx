'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Database, FolderPlus, Plus, Star, Trash2, X } from 'lucide-react';
import { useFinance } from './FinanceContext';
import type { QuoteSummary } from '@/lib/types';
import { formatPrice, formatSignedChange } from '@/lib/format';
import { PriceBadge } from './PriceBadge';

interface WatchlistCardProps {
  quotesBySymbol: Record<string, QuoteSummary>;
  onRefreshNeeded?: () => void;
}

export function WatchlistCard({ quotesBySymbol, onRefreshNeeded }: WatchlistCardProps) {
  const {
    watchlists,
    activeWatchlist,
    setActiveWatchlistId,
    createWatchlist,
    watchlist,
    addToWatchlist,
    removeFromWatchlist,
    storageBackend,
  } = useFinance();

  const [newTicker, setNewTicker] = useState('');
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleaned = newTicker.trim().toUpperCase();
    if (!cleaned) return;
    if (!cleaned.includes('.') && !cleaned.startsWith('^') && !cleaned.includes('=')) {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(cleaned)}`);
        if (res.ok) {
          const data = (await res.json()) as { results?: Array<{ symbol: string }> };
          const exact = data.results?.find(
            (r) => r.symbol === cleaned || r.symbol === `${cleaned}.NS`
          );
          if (exact) cleaned = exact.symbol;
        }
      } catch {
        // Fallback to raw ticker
      }
    }
    addToWatchlist(cleaned);
    setNewTicker('');
    onRefreshNeeded?.();
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createWatchlist(newListName);
    setNewListName('');
    setCreatingList(false);
  };

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Watchlists</h2>
          {storageBackend === 'supabase' ? (
            <span
              title="Synced with Supabase Postgres"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--gain-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--gain-text)]"
            >
              <Database className="h-2.5 w-2.5" />
              Supabase
            </span>
          ) : storageBackend === 'local' ? (
            <span
              title="Saved locally until supabase/schema.sql is run in Supabase SQL Editor"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
            >
              Local
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setCreatingList((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)] transition-colors"
        >
          {creatingList ? <X className="h-3 w-3" /> : <FolderPlus className="h-3 w-3" />}
          {creatingList ? 'Cancel' : 'New list'}
        </button>
      </div>

      {/* Named Watchlist Tabs */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {watchlists.map((wl) => {
          const active = wl.id === activeWatchlist.id;
          return (
            <button
              key={wl.id}
              type="button"
              onClick={() => setActiveWatchlistId(wl.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#d93025] text-white shadow-xs'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{wl.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {wl.symbols.length}
              </span>
            </button>
          );
        })}
      </div>

      {activeWatchlist.description && (
        <div className="mb-2.5 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
          <span>{activeWatchlist.description}</span>
          <span className="font-medium text-[var(--text-primary)]">{watchlist.length} stocks</span>
        </div>
      )}

      {creatingList && (
        <form onSubmit={handleCreateList} className="mb-3 flex gap-1.5">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="Watchlist name..."
            className="min-w-0 flex-1 rounded-xl border border-[var(--accent-blue)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
            required
          />
          <button
            type="submit"
            className="rounded-xl bg-[#d93025] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b8251b]"
          >
            Create
          </button>
        </form>
      )}

      <form onSubmit={handleAdd} className="mb-3 flex gap-1.5">
        <input
          type="text"
          value={newTicker}
          onChange={(e) => setNewTicker(e.target.value)}
          placeholder={`Add to ${activeWatchlist.name} (e.g. WIPRO.NS)`}
          className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-[#1a73e8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1557b0] transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {watchlist.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
          No symbols in {activeWatchlist.name} yet. Add a ticker above or click ☆ on any stock.
        </p>
      ) : (
        <div className="max-h-[420px] overflow-y-auto divide-y divide-[var(--border-hairline)] pr-0.5">
          {watchlist.map((sym) => {
            const q = quotesBySymbol[sym];
            const isGain = (q?.changePercent ?? 0) >= 0;
            return (
              <div
                key={sym}
                className="group flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
              >
                <Link href={`/quote/${encodeURIComponent(sym)}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)]">
                      {sym.replace('.NS', '')}
                    </span>
                    {q && (
                      <span className="truncate text-xs text-[var(--text-secondary)]">
                        {q.name}
                      </span>
                    )}
                  </div>
                </Link>

                <div className="flex items-center gap-2 shrink-0">
                  {q ? (
                    <Link
                      href={`/quote/${encodeURIComponent(sym)}`}
                      className="flex items-center gap-2 text-right tabular-nums"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {formatPrice(q.price, q.currency, q.assetType === 'index')}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'
                          }`}
                        >
                          {formatSignedChange(q.change, q.currency, q.assetType === 'index')}
                        </div>
                      </div>
                      <PriceBadge changePercent={q.changePercent} size="sm" showIcon={false} />
                    </Link>
                  ) : (
                    <span className="text-xs text-[var(--text-secondary)]">Loading...</span>
                  )}

                  <button
                    type="button"
                    onClick={() => removeFromWatchlist(sym)}
                    aria-label={`Remove ${sym} from ${activeWatchlist.name}`}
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
