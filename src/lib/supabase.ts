import { DEFAULT_PORTFOLIO, DEFAULT_WATCHLISTS } from './market-universe';
import type { MfHolding, NamedWatchlist, PortfolioHolding } from './types';

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

async function supabaseFetch(
  path: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { ok: false, status: 0, data: { error: 'Supabase env vars not configured' } };
  }

  const headers = new Headers(init.headers);
  headers.set('apikey', cfg.key);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...init,
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { ok: res.ok, status: res.status, data };
}

interface DbWatchlistRow {
  id: string;
  name: string;
  description: string | null;
  symbols: string[];
  sort_order: number;
}

interface DbHoldingRow {
  id: string;
  symbol: string;
  shares: number | string;
  avg_cost: number | string;
  added_at: string;
}

interface DbMfHoldingRow {
  id: string;
  symbol: string;
  units: number | string;
  avg_nav: number | string;
  added_at: string;
}

export async function loadWatchlistsFromSupabase(): Promise<{
  backend: 'supabase' | 'uninitialized';
  watchlists: NamedWatchlist[];
}> {
  const res = await supabaseFetch('watchlists?select=*&order=sort_order.asc,created_at.asc');
  if (!res.ok || !Array.isArray(res.data)) {
    return { backend: 'uninitialized', watchlists: DEFAULT_WATCHLISTS };
  }

  const rows = res.data as DbWatchlistRow[];
  if (rows.length === 0) {
    // Seed defaults automatically into empty table
    const seedBody = DEFAULT_WATCHLISTS.map((wl, idx) => ({
      id: wl.id,
      name: wl.name,
      description: wl.description ?? null,
      symbols: wl.symbols,
      sort_order: idx + 1,
    }));
    await supabaseFetch('watchlists', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(seedBody),
    });
    return { backend: 'supabase', watchlists: DEFAULT_WATCHLISTS };
  }

  return {
    backend: 'supabase',
    watchlists: rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? undefined,
      symbols: Array.isArray(r.symbols) ? r.symbols : [],
    })),
  };
}

export async function saveWatchlistToSupabase(
  watchlist: NamedWatchlist,
  sortOrder?: number
): Promise<boolean> {
  const payload: Record<string, unknown> = {
    id: watchlist.id,
    name: watchlist.name,
    description: watchlist.description ?? null,
    symbols: watchlist.symbols,
    updated_at: new Date().toISOString(),
  };
  if (sortOrder !== undefined) {
    payload.sort_order = sortOrder;
  }

  const res = await supabaseFetch('watchlists?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

export async function deleteWatchlistFromSupabase(id: string): Promise<boolean> {
  const res = await supabaseFetch(`watchlists?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return res.ok;
}

const STOCK_PORTFOLIO_TABLES = ['stock_portfolio_holdings', 'portfolio_holdings'] as const;

export async function loadPortfolioFromSupabase(): Promise<{
  backend: 'supabase' | 'uninitialized';
  holdings: PortfolioHolding[];
}> {
  for (const table of STOCK_PORTFOLIO_TABLES) {
    const res = await supabaseFetch(`${table}?select=*&order=added_at.desc`);
    if (res.ok && Array.isArray(res.data)) {
      const rows = res.data as DbHoldingRow[];
      return {
        backend: 'supabase',
        holdings: rows.map((r) => ({
          id: r.id,
          symbol: r.symbol,
          shares: Number(r.shares),
          avgCost: Number(r.avg_cost),
          addedAt: r.added_at,
        })),
      };
    }
    if (res.status !== 404) break;
  }

  return { backend: 'uninitialized', holdings: DEFAULT_PORTFOLIO };
}

export async function saveHoldingToSupabase(holding: PortfolioHolding): Promise<boolean> {
  const payload = JSON.stringify({
    id: holding.id,
    symbol: holding.symbol,
    shares: holding.shares,
    avg_cost: holding.avgCost,
    added_at: holding.addedAt,
  });

  for (const table of STOCK_PORTFOLIO_TABLES) {
    const res = await supabaseFetch(`${table}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: payload,
    });
    if (res.ok) return true;
    if (res.status !== 404) return false;
  }
  return false;
}

export async function deleteHoldingFromSupabase(id: string): Promise<boolean> {
  for (const table of STOCK_PORTFOLIO_TABLES) {
    const res = await supabaseFetch(`${table}?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) return true;
    if (res.status !== 404) return false;
  }
  return false;
}

export async function loadMfPortfolioFromSupabase(): Promise<{
  backend: 'supabase' | 'uninitialized';
  holdings: MfHolding[];
}> {
  const res = await supabaseFetch('mf_portfolio_holdings?select=*&order=added_at.desc');
  if (!res.ok || !Array.isArray(res.data)) {
    return { backend: 'uninitialized', holdings: [] };
  }

  const rows = res.data as DbMfHoldingRow[];
  return {
    backend: 'supabase',
    holdings: rows.map((r) => ({
      id: r.id,
      symbol: r.symbol,
      units: Number(r.units),
      avgNav: Number(r.avg_nav),
      addedAt: r.added_at,
    })),
  };
}

export async function saveMfHoldingToSupabase(holding: MfHolding): Promise<boolean> {
  const res = await supabaseFetch('mf_portfolio_holdings?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: holding.id,
      symbol: holding.symbol,
      units: holding.units,
      avg_nav: holding.avgNav,
      added_at: holding.addedAt,
    }),
  });
  return res.ok;
}

export async function deleteMfHoldingFromSupabase(id: string): Promise<boolean> {
  const res = await supabaseFetch(`mf_portfolio_holdings?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return res.ok;
}
