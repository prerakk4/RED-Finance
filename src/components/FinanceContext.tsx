'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PORTFOLIO, DEFAULT_WATCHLISTS } from '@/lib/market-universe';
import type { NamedWatchlist, PortfolioHolding } from '@/lib/types';

export type DataMode = 'auto' | 'simulated';

interface FinanceContextValue {
  watchlists: NamedWatchlist[];
  activeWatchlistId: string;
  activeWatchlist: NamedWatchlist;
  setActiveWatchlistId: (id: string) => void;
  createWatchlist: (name: string) => void;
  deleteWatchlist: (id: string) => void;
  watchlist: string[];
  allWatchlistSymbols: string[];
  isInWatchlist: (symbol: string) => boolean;
  toggleWatchlist: (symbol: string) => void;
  addToWatchlist: (symbol: string) => void;
  removeFromWatchlist: (symbol: string) => void;
  portfolio: PortfolioHolding[];
  addHolding: (symbol: string, shares: number, avgCost: number) => void;
  removeHolding: (id: string) => void;
  dataMode: DataMode;
  setDataMode: (mode: DataMode) => void;
  autoRefresh: boolean;
  setAutoRefresh: (value: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  hydrated: boolean;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

const WATCHLISTS_KEY = 'red_finance_watchlists_v1';
const ACTIVE_WATCHLIST_KEY = 'red_finance_active_wl_v1';
const PORTFOLIO_KEY = 'red_finance_portfolio_v1';
const MODE_KEY = 'agy_finance_datamode_v1';
const THEME_KEY = 'agy_finance_theme_v1';

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [watchlists, setWatchlists] = useState<NamedWatchlist[]>(DEFAULT_WATCHLISTS);
  const [activeWatchlistId, setActiveWatchlistIdState] = useState<string>(DEFAULT_WATCHLISTS[0].id);
  const [portfolio, setPortfolio] = useState<PortfolioHolding[]>(DEFAULT_PORTFOLIO);
  const [dataMode, setDataModeState] = useState<DataMode>('auto');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedWls = localStorage.getItem(WATCHLISTS_KEY);
      if (savedWls) {
        const parsed = JSON.parse(savedWls) as NamedWatchlist[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWatchlists(parsed);
          const savedActive = localStorage.getItem(ACTIVE_WATCHLIST_KEY);
          if (savedActive && parsed.some((w) => w.id === savedActive)) {
            setActiveWatchlistIdState(savedActive);
          } else {
            setActiveWatchlistIdState(parsed[0].id);
          }
        }
      }
      const savedPf = localStorage.getItem(PORTFOLIO_KEY);
      if (savedPf) {
        const parsed = JSON.parse(savedPf) as PortfolioHolding[];
        if (Array.isArray(parsed)) setPortfolio(parsed);
      }
      const savedMode = localStorage.getItem(MODE_KEY);
      if (savedMode === 'auto' || savedMode === 'simulated') {
        setDataModeState(savedMode);
      }
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark') {
        setDarkMode(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WATCHLISTS_KEY, JSON.stringify(watchlists));
      localStorage.setItem(ACTIVE_WATCHLIST_KEY, activeWatchlistId);
    } catch {
      // Ignore
    }
  }, [watchlists, activeWatchlistId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(portfolio));
    } catch {
      // Ignore
    }
  }, [portfolio, hydrated]);

  const setActiveWatchlistId = useCallback((id: string) => {
    setActiveWatchlistIdState(id);
  }, []);

  const activeWatchlist = useMemo(
    () => watchlists.find((w) => w.id === activeWatchlistId) ?? watchlists[0],
    [watchlists, activeWatchlistId]
  );

  const watchlist = activeWatchlist.symbols;

  const allWatchlistSymbols = useMemo(() => {
    const set = new Set<string>();
    for (const wl of watchlists) {
      for (const s of wl.symbols) set.add(s);
    }
    return Array.from(set);
  }, [watchlists]);

  const createWatchlist = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = `wl-${Date.now()}`;
    setWatchlists((prev) => [...prev, { id, name: trimmed, symbols: [] }]);
    setActiveWatchlistIdState(id);
  }, []);

  const deleteWatchlist = useCallback(
    (id: string) => {
      setWatchlists((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((w) => w.id !== id);
        if (activeWatchlistId === id && next[0]) {
          setActiveWatchlistIdState(next[0].id);
        }
        return next;
      });
    },
    [activeWatchlistId]
  );

  const setDataMode = useCallback((mode: DataMode) => {
    setDataModeState(mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const isInWatchlist = useCallback(
    (symbol: string) => watchlist.includes(symbol.toUpperCase()),
    [watchlist]
  );

  const addToWatchlist = useCallback(
    (symbol: string) => {
      const upper = symbol.toUpperCase().trim();
      if (!upper) return;
      setWatchlists((prev) =>
        prev.map((w) =>
          w.id === activeWatchlist.id && !w.symbols.includes(upper)
            ? { ...w, symbols: [upper, ...w.symbols] }
            : w
        )
      );
    },
    [activeWatchlist.id]
  );

  const removeFromWatchlist = useCallback(
    (symbol: string) => {
      const upper = symbol.toUpperCase().trim();
      setWatchlists((prev) =>
        prev.map((w) =>
          w.id === activeWatchlist.id
            ? { ...w, symbols: w.symbols.filter((s) => s !== upper) }
            : w
        )
      );
    },
    [activeWatchlist.id]
  );

  const toggleWatchlist = useCallback(
    (symbol: string) => {
      const upper = symbol.toUpperCase().trim();
      setWatchlists((prev) =>
        prev.map((w) => {
          if (w.id !== activeWatchlist.id) return w;
          const exists = w.symbols.includes(upper);
          return {
            ...w,
            symbols: exists ? w.symbols.filter((s) => s !== upper) : [upper, ...w.symbols],
          };
        })
      );
    },
    [activeWatchlist.id]
  );

  const addHolding = useCallback((symbol: string, shares: number, avgCost: number) => {
    const upper = symbol.toUpperCase().trim();
    if (!upper || shares <= 0 || avgCost <= 0) return;
    setPortfolio((prev) => {
      const existing = prev.find((h) => h.symbol === upper);
      if (existing) {
        const totalShares = existing.shares + shares;
        const blendedCost =
          (existing.shares * existing.avgCost + shares * avgCost) / totalShares;
        return prev.map((h) =>
          h.id === existing.id
            ? { ...h, shares: Number(totalShares.toFixed(4)), avgCost: Number(blendedCost.toFixed(2)) }
            : h
        );
      }
      return [
        {
          id: `lot-${Date.now()}`,
          symbol: upper,
          shares,
          avgCost,
          addedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, []);

  const removeHolding = useCallback((id: string) => {
    setPortfolio((prev) => prev.filter((h) => h.id !== id));
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        watchlists,
        activeWatchlistId,
        activeWatchlist,
        setActiveWatchlistId,
        createWatchlist,
        deleteWatchlist,
        watchlist,
        allWatchlistSymbols,
        isInWatchlist,
        toggleWatchlist,
        addToWatchlist,
        removeFromWatchlist,
        portfolio,
        addHolding,
        removeHolding,
        dataMode,
        setDataMode,
        autoRefresh,
        setAutoRefresh,
        darkMode,
        toggleDarkMode,
        hydrated,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
