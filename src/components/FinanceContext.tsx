'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PORTFOLIO, DEFAULT_WATCHLISTS } from '@/lib/market-universe';
import type { MfHolding, NamedWatchlist, PortfolioHolding } from '@/lib/types';

export type StorageBackend = 'loading' | 'supabase' | 'local';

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
  mfPortfolio: MfHolding[];
  addMfHolding: (symbol: string, units: number, avgNav: number) => void;
  removeMfHolding: (id: string) => void;
  autoRefresh: boolean;
  setAutoRefresh: (value: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  storageBackend: StorageBackend;
  hydrated: boolean;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

const WATCHLISTS_KEY = 'red_finance_watchlists_v2';
const ACTIVE_WATCHLIST_KEY = 'red_finance_active_wl_v2';
const PORTFOLIO_KEY = 'red_finance_portfolio_v1';
const MF_PORTFOLIO_KEY = 'red_finance_mf_portfolio_v1';
const THEME_KEY = 'agy_finance_theme_v1';

function syncWatchlistToServer(watchlist: NamedWatchlist, sortOrder?: number) {
  fetch('/api/watchlists', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ watchlist, sortOrder }),
  }).catch(() => {});
}

function syncHoldingToEndpoint(endpoint: string, holding: PortfolioHolding | MfHolding) {
  fetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ holding }),
  }).catch(() => {});
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [watchlists, setWatchlists] = useState<NamedWatchlist[]>(DEFAULT_WATCHLISTS);
  const [activeWatchlistId, setActiveWatchlistIdState] = useState<string>(DEFAULT_WATCHLISTS[0].id);
  const [portfolio, setPortfolio] = useState<PortfolioHolding[]>(DEFAULT_PORTFOLIO);
  const [mfPortfolio, setMfPortfolio] = useState<MfHolding[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [storageBackend, setStorageBackend] = useState<StorageBackend>('loading');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;

    // Load local defaults first for instant render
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
      const savedMfPf = localStorage.getItem(MF_PORTFOLIO_KEY);
      if (savedMfPf) {
        const parsed = JSON.parse(savedMfPf) as MfHolding[];
        if (Array.isArray(parsed)) setMfPortfolio(parsed);
      }
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark') {
        setDarkMode(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage errors
    }

    // Hydrate from Supabase if tables exist
    (async () => {
      try {
        const [wlRes, pfRes, mfRes] = await Promise.all([
          fetch('/api/watchlists'),
          fetch('/api/portfolio'),
          fetch('/api/mf-portfolio'),
        ]);
        if (!active) return;

        let usedSupabase = false;
        if (wlRes.ok) {
          const wlData = (await wlRes.json()) as {
            backend: 'supabase' | 'uninitialized';
            watchlists: NamedWatchlist[];
          };
          if (wlData.backend === 'supabase' && Array.isArray(wlData.watchlists) && wlData.watchlists.length > 0) {
            usedSupabase = true;
            setWatchlists(wlData.watchlists);
            setActiveWatchlistIdState((prev) =>
              wlData.watchlists.some((w) => w.id === prev) ? prev : wlData.watchlists[0].id
            );
          }
        }
        if (pfRes.ok) {
          const pfData = (await pfRes.json()) as {
            backend: 'supabase' | 'uninitialized';
            holdings: PortfolioHolding[];
          };
          if (pfData.backend === 'supabase' && Array.isArray(pfData.holdings)) {
            usedSupabase = true;
            setPortfolio(pfData.holdings);
          }
        }
        if (mfRes.ok) {
          const mfData = (await mfRes.json()) as {
            backend: 'supabase' | 'uninitialized';
            holdings: MfHolding[];
          };
          if (mfData.backend === 'supabase' && Array.isArray(mfData.holdings)) {
            usedSupabase = true;
            setMfPortfolio(mfData.holdings);
          }
        }
        setStorageBackend(usedSupabase ? 'supabase' : 'local');
      } catch {
        if (active) setStorageBackend('local');
      } finally {
        if (active) setHydrated(true);
      }
    })();

    return () => {
      active = false;
    };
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
      localStorage.setItem(MF_PORTFOLIO_KEY, JSON.stringify(mfPortfolio));
    } catch {
      // Ignore
    }
  }, [portfolio, mfPortfolio, hydrated]);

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

  const createWatchlist = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `wl-${Date.now()}`;
      const newList: NamedWatchlist = { id, name: trimmed, symbols: [] };
      setWatchlists((prev) => {
        syncWatchlistToServer(newList, prev.length + 1);
        return [...prev, newList];
      });
      setActiveWatchlistIdState(id);
    },
    []
  );

  const deleteWatchlist = useCallback(
    (id: string) => {
      setWatchlists((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((w) => w.id !== id);
        if (activeWatchlistId === id && next[0]) {
          setActiveWatchlistIdState(next[0].id);
        }
        fetch(`/api/watchlists?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(
          () => {}
        );
        return next;
      });
    },
    [activeWatchlistId]
  );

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
        prev.map((w) => {
          if (w.id !== activeWatchlist.id || w.symbols.includes(upper)) return w;
          const updated = { ...w, symbols: [upper, ...w.symbols] };
          syncWatchlistToServer(updated);
          return updated;
        })
      );
    },
    [activeWatchlist.id]
  );

  const removeFromWatchlist = useCallback(
    (symbol: string) => {
      const upper = symbol.toUpperCase().trim();
      setWatchlists((prev) =>
        prev.map((w) => {
          if (w.id !== activeWatchlist.id) return w;
          const updated = { ...w, symbols: w.symbols.filter((s) => s !== upper) };
          syncWatchlistToServer(updated);
          return updated;
        })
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
          const updated = {
            ...w,
            symbols: exists ? w.symbols.filter((s) => s !== upper) : [upper, ...w.symbols],
          };
          syncWatchlistToServer(updated);
          return updated;
        })
      );
    },
    [activeWatchlist.id]
  );

  const addHolding = useCallback((symbol: string, shares: number, avgCost: number) => {
    const upper = symbol.toUpperCase().trim();
    if (!upper || !Number.isInteger(shares) || shares <= 0 || avgCost <= 0) return;
    setPortfolio((prev) => {
      const existing = prev.find((h) => h.symbol === upper);
      if (existing) {
        const totalShares = existing.shares + shares;
        const blendedCost =
          (existing.shares * existing.avgCost + shares * avgCost) / totalShares;
        const updated: PortfolioHolding = {
          ...existing,
          shares: Math.round(totalShares),
          avgCost: Number(blendedCost.toFixed(2)),
        };
        syncHoldingToEndpoint('/api/portfolio', updated);
        return prev.map((h) => (h.id === existing.id ? updated : h));
      }
      const created: PortfolioHolding = {
        id: `lot-${Date.now()}`,
        symbol: upper,
        shares,
        avgCost,
        addedAt: new Date().toISOString(),
      };
      syncHoldingToEndpoint('/api/portfolio', created);
      return [created, ...prev];
    });
  }, []);

  const removeHolding = useCallback((id: string) => {
    setPortfolio((prev) => prev.filter((h) => h.id !== id));
    fetch(`/api/portfolio?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  }, []);

  const addMfHolding = useCallback((symbol: string, units: number, avgNav: number) => {
    const upper = symbol.toUpperCase().trim();
    if (!upper || units <= 0 || avgNav <= 0) return;
    setMfPortfolio((prev) => {
      const existing = prev.find((h) => h.symbol === upper);
      if (existing) {
        const totalUnits = existing.units + units;
        const blendedNav =
          (existing.units * existing.avgNav + units * avgNav) / totalUnits;
        const updated: MfHolding = {
          ...existing,
          units: Number(totalUnits.toFixed(4)),
          avgNav: Number(blendedNav.toFixed(4)),
        };
        syncHoldingToEndpoint('/api/mf-portfolio', updated);
        return prev.map((h) => (h.id === existing.id ? updated : h));
      }
      const created: MfHolding = {
        id: `mf-lot-${Date.now()}`,
        symbol: upper,
        units,
        avgNav,
        addedAt: new Date().toISOString(),
      };
      syncHoldingToEndpoint('/api/mf-portfolio', created);
      return [created, ...prev];
    });
  }, []);

  const removeMfHolding = useCallback((id: string) => {
    setMfPortfolio((prev) => prev.filter((h) => h.id !== id));
    fetch(`/api/mf-portfolio?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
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
        mfPortfolio,
        addMfHolding,
        removeMfHolding,
        autoRefresh,
        setAutoRefresh,
        darkMode,
        toggleDarkMode,
        storageBackend,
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
