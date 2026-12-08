import type { ChartPoint, QuoteSummary, SearchResultItem, Timeframe } from './types';

export interface PopularMutualFund {
  symbol: string;
  schemeCode: string;
  name: string;
}

export const POPULAR_MUTUAL_FUNDS: PopularMutualFund[] = [
  {
    symbol: 'MF-122639',
    schemeCode: '122639',
    name: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
  },
  {
    symbol: 'MF-118989',
    schemeCode: '118989',
    name: 'HDFC Mid Cap Fund - Direct Plan - Growth Option',
  },
  {
    symbol: 'MF-125497',
    schemeCode: '125497',
    name: 'SBI Small Cap Fund - Direct Plan - Growth',
  },
  {
    symbol: 'MF-118778',
    schemeCode: '118778',
    name: 'Nippon India Small Cap Fund - Direct Plan - Growth Option',
  },
  {
    symbol: 'MF-120586',
    schemeCode: '120586',
    name: 'ICICI Prudential Large Cap Fund - Direct Plan - Growth',
  },
  {
    symbol: 'MF-120716',
    schemeCode: '120716',
    name: 'UTI Nifty 50 Index Fund - Direct Plan - Growth',
  },
  {
    symbol: 'MF-120828',
    schemeCode: '120828',
    name: 'Quant Small Cap Fund - Direct Plan - Growth Option',
  },
  {
    symbol: 'MF-147622',
    schemeCode: '147622',
    name: 'Motilal Oswal Nifty Midcap 150 Index Fund - Direct Plan - Growth',
  },
];

interface MfApiMeta {
  fund_house?: string;
  scheme_type?: string;
  scheme_category?: string;
  scheme_code?: number | string;
  scheme_name?: string;
  isin_growth?: string | null;
  isin_div_reinvestment?: string | null;
}

interface MfApiNavRow {
  date: string; // DD-MM-YYYY
  nav: string;
}

interface MfApiSchemePayload {
  meta?: MfApiMeta;
  data?: MfApiNavRow[];
  status?: string;
}

interface MfSearchRow {
  schemeCode: number;
  schemeName: string;
}

interface ParsedNavPoint {
  timestamp: number;
  dateStr: string;
  nav: number;
}

interface CachedMfScheme {
  expiresAt: number;
  meta: MfApiMeta;
  pointsAsc: ParsedNavPoint[]; // oldest -> newest
}

const MF_SCHEME_CACHE = new Map<string, CachedMfScheme>();
const MF_SEARCH_CACHE = new Map<string, { expiresAt: number; items: SearchResultItem[] }>();
const MF_TTL_MS = 5 * 60_000; // NAV updates once daily; 5 min cache keeps UI instant

/**
 * Extracts numeric AMFI scheme code from `MF-122639` or a 6-digit scheme code like `122639`.
 */
export function extractMfSchemeCode(rawSymbol: string): string | null {
  const upper = rawSymbol.toUpperCase().trim();
  const prefixed = upper.match(/^MF-(\d{5,7})$/);
  if (prefixed) return prefixed[1];
  const bare = upper.match(/^(\d{6})$/);
  if (bare) return bare[1];
  return null;
}

export function formatMfSymbol(schemeCode: string | number): string {
  return `MF-${String(schemeCode).trim()}`;
}

function parseAmfiDate(dateStr: string): number | null {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const day = Number(parts[0]);
  const month = Number(parts[1]);
  const year = Number(parts[2]);
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null;
  return Date.UTC(year, month - 1, day);
}

function formatNavLabel(tsMs: number, timeframe: Timeframe): string {
  const d = new Date(tsMs);
  if (timeframe === '1D' || timeframe === '5D' || timeframe === '1M' || timeframe === '6M' || timeframe === 'YTD') {
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

function selectPointsForTimeframe(pointsAsc: ParsedNavPoint[], timeframe: Timeframe): ParsedNavPoint[] {
  if (pointsAsc.length === 0) return [];
  const latestTs = pointsAsc[pointsAsc.length - 1].timestamp;
  const DAY = 86_400_000;

  let filtered: ParsedNavPoint[];
  switch (timeframe) {
    case '1D':
      // Mutual funds publish one EOD NAV per day; show last 7 updates for a clean mini-trend
      filtered = pointsAsc.slice(-7);
      break;
    case '5D':
      filtered = pointsAsc.slice(-10);
      break;
    case '1M':
      filtered = pointsAsc.filter((p) => p.timestamp >= latestTs - 30 * DAY);
      break;
    case '6M':
      filtered = pointsAsc.filter((p) => p.timestamp >= latestTs - 183 * DAY);
      break;
    case 'YTD': {
      const latestYear = new Date(latestTs).getUTCFullYear();
      const jan1 = Date.UTC(latestYear, 0, 1);
      filtered = pointsAsc.filter((p) => p.timestamp >= jan1);
      break;
    }
    case '1Y':
      filtered = pointsAsc.filter((p) => p.timestamp >= latestTs - 365 * DAY);
      break;
    case '5Y':
      filtered = pointsAsc.filter((p) => p.timestamp >= latestTs - 5 * 365 * DAY);
      break;
    case 'MAX':
    default:
      filtered = pointsAsc;
      break;
  }

  if (filtered.length === 0) {
    filtered = pointsAsc.slice(-7);
  }

  if (filtered.length <= 120) return filtered;
  const step = Math.ceil(filtered.length / 120);
  const sampled = filtered.filter((_, idx) => idx % step === 0);
  const last = filtered[filtered.length - 1];
  if (sampled[sampled.length - 1] !== last) sampled.push(last);
  return sampled;
}

async function loadMfScheme(schemeCode: string): Promise<CachedMfScheme | null> {
  const cached = MF_SCHEME_CACHE.get(schemeCode);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  try {
    const res = await fetch(`https://api.mfapi.in/mf/${encodeURIComponent(schemeCode)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const json = (await res.json()) as MfApiSchemePayload;
    if (!json.meta || !Array.isArray(json.data) || json.data.length === 0) return null;

    const pointsAsc: ParsedNavPoint[] = [];
    for (let i = json.data.length - 1; i >= 0; i--) {
      const row = json.data[i];
      const nav = Number(row.nav);
      const ts = parseAmfiDate(row.date);
      if (ts !== null && Number.isFinite(nav) && nav > 0) {
        pointsAsc.push({ timestamp: ts, dateStr: row.date, nav });
      }
    }

    if (pointsAsc.length === 0) return null;

    const entry: CachedMfScheme = {
      expiresAt: Date.now() + MF_TTL_MS,
      meta: json.meta,
      pointsAsc,
    };
    MF_SCHEME_CACHE.set(schemeCode, entry);
    return entry;
  } catch {
    return null;
  }
}

export async function fetchMutualFundDetail(
  schemeCode: string,
  timeframe: Timeframe = '1M'
): Promise<{ quote: QuoteSummary; chart: ChartPoint[] } | null> {
  const scheme = await loadMfScheme(schemeCode);
  if (!scheme) return null;

  const { meta, pointsAsc } = scheme;
  const latest = pointsAsc[pointsAsc.length - 1];
  const prev = pointsAsc.length >= 2 ? pointsAsc[pointsAsc.length - 2] : latest;

  const symbol = formatMfSymbol(meta.scheme_code ?? schemeCode);
  const price = Number(latest.nav.toFixed(4));
  const previousClose = Number(prev.nav.toFixed(4));
  const change = Number((price - previousClose).toFixed(4));
  const changePercent = previousClose > 0 ? Number(((change / previousClose) * 100).toFixed(2)) : 0;

  const oneYearAgo = latest.timestamp - 365 * 86_400_000;
  const yearSlice = pointsAsc.filter((p) => p.timestamp >= oneYearAgo);
  const rangeSource = yearSlice.length > 0 ? yearSlice : pointsAsc.slice(-252);
  const yearHigh = Number(Math.max(...rangeSource.map((p) => p.nav)).toFixed(4));
  const yearLow = Number(Math.min(...rangeSource.map((p) => p.nav)).toFixed(4));

  const chartSlice = selectPointsForTimeframe(pointsAsc, timeframe);
  const chart: ChartPoint[] = chartSlice.map((p) => {
    const val = Number(p.nav.toFixed(4));
    return {
      timestamp: p.timestamp,
      label: formatNavLabel(p.timestamp, timeframe),
      open: val,
      high: val,
      low: val,
      close: val,
      volume: 0,
    };
  });

  const fundHouse = meta.fund_house || 'AMFI Registered AMC';
  const category = meta.scheme_category || 'Mutual Fund';
  const schemeType = meta.scheme_type || 'Open Ended Schemes';
  const schemeName = meta.scheme_name || symbol;
  const isin = meta.isin_growth || meta.isin_div_reinvestment;

  const quote: QuoteSummary = {
    symbol,
    name: schemeName,
    exchange: 'AMFI',
    currency: 'INR',
    assetType: 'mutualfund',
    price,
    previousClose,
    change,
    changePercent,
    marketState: 'CLOSED',
    open: previousClose,
    dayHigh: price,
    dayLow: price,
    yearHigh,
    yearLow,
    volume: 0,
    avgVolume: 0,
    marketCap: null,
    peRatio: null,
    eps: null,
    dividendYield: null,
    beta: null,
    sector: category,
    industry: fundHouse,
    ceo: schemeType,
    employees: null,
    headquarters: 'India',
    founded: latest.dateStr ? `Latest NAV: ${latest.dateStr}` : '—',
    website: 'https://www.amfiindia.com',
    description: `${schemeName} is managed by ${fundHouse} (${category}, ${schemeType}). AMFI Scheme Code: ${schemeCode}${isin ? ` · ISIN: ${isin}` : ''}. Latest published NAV: ₹${price.toFixed(2)} as of ${latest.dateStr}.`,
    peers: POPULAR_MUTUAL_FUNDS.filter((p) => p.symbol !== symbol)
      .slice(0, 4)
      .map((p) => p.symbol),
    source: 'live-amfi',
    updatedAt: new Date().toISOString(),
  };

  return { quote, chart };
}

export async function searchMutualFunds(query: string, limit = 8): Promise<SearchResultItem[]> {
  const q = query.trim();
  if (!q) {
    return POPULAR_MUTUAL_FUNDS.slice(0, limit).map((f) => ({
      symbol: f.symbol,
      name: f.name,
      exchange: 'AMFI',
      assetType: 'mutualfund',
    }));
  }

  const code = extractMfSchemeCode(q);
  if (code) {
    const scheme = await loadMfScheme(code);
    if (scheme?.meta?.scheme_name) {
      return [
        {
          symbol: formatMfSymbol(code),
          name: scheme.meta.scheme_name,
          exchange: 'AMFI',
          assetType: 'mutualfund',
        },
      ];
    }
  }

  const cacheKey = `${q.toLowerCase()}:${limit}`;
  const cached = MF_SEARCH_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.items;
  }

  try {
    const res = await fetch(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(q)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
      cache: 'no-store',
    });
    if (!res.ok) return [];

    const rows = (await res.json()) as MfSearchRow[];
    if (!Array.isArray(rows) || rows.length === 0) return [];

    // Rank Direct Plan & Growth options highest while preserving relevance
    const ranked = [...rows].sort((a, b) => {
      const aName = a.schemeName.toLowerCase();
      const bName = b.schemeName.toLowerCase();
      const aScore = (aName.includes('direct') ? 2 : 0) + (aName.includes('growth') ? 1 : 0);
      const bScore = (bName.includes('direct') ? 2 : 0) + (bName.includes('growth') ? 1 : 0);
      return bScore - aScore;
    });

    const items: SearchResultItem[] = ranked.slice(0, limit).map((row) => ({
      symbol: formatMfSymbol(row.schemeCode),
      name: row.schemeName,
      exchange: 'AMFI',
      assetType: 'mutualfund',
    }));

    MF_SEARCH_CACHE.set(cacheKey, { expiresAt: Date.now() + MF_TTL_MS, items });
    return items;
  } catch {
    return [];
  }
}
