import { fetchLiveMarketNews, getMarketState } from './market-helpers';
import { SEED_ASSETS, SEED_MAP } from './market-universe';
import {
  extractMfSchemeCode,
  fetchMutualFundDetail,
  formatMfSymbol,
  POPULAR_MUTUAL_FUNDS,
  searchMutualFunds,
} from './mutual-funds';
import { NSE_CATALOG, NSE_MAP, resolveNseSymbol } from './nse-catalog';
import type {
  ChartPoint,
  DataSource,
  MarketIndexItem,
  MarketOverviewResponse,
  QuoteSummary,
  SearchResultItem,
  StockDetailResponse,
  Timeframe,
} from './types';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE = new Map<string, CacheEntry<unknown>>();
const QUOTE_TTL_MS = 8_000;
const CHART_TTL_MS = 20_000;

function getCached<T>(key: string): T | null {
  const entry = CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    CACHE.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): T {
  CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

const YAHOO_RANGE_MAP: Record<Timeframe, { range: string; interval: string }> = {
  '1D': { range: '1d', interval: '5m' },
  '5D': { range: '5d', interval: '30m' },
  '1M': { range: '1mo', interval: '1d' },
  '6M': { range: '6mo', interval: '1d' },
  YTD: { range: 'ytd', interval: '1d' },
  '1Y': { range: '1y', interval: '1wk' },
  '5Y': { range: '5y', interval: '1mo' },
  MAX: { range: 'max', interval: '3mo' },
};

function formatYahooTimestamp(tsSeconds: number, timeframe: Timeframe): string {
  const date = new Date(tsSeconds * 1000);
  if (timeframe === '1D') {
    return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }
  if (timeframe === '5D') {
    return date.toLocaleDateString('en-IN', { weekday: 'short', hour: 'numeric' });
  }
  if (timeframe === '1M' || timeframe === '6M' || timeframe === 'YTD') {
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

function inferAssetDefaults(symbol: string): Omit<
  QuoteSummary,
  'price' | 'previousClose' | 'change' | 'changePercent' | 'open' | 'dayHigh' | 'dayLow' | 'yearHigh' | 'yearLow' | 'volume' | 'source' | 'updatedAt'
> {
  const seed = SEED_MAP.get(symbol);
  if (seed) {
    return {
      symbol: seed.symbol,
      name: seed.name,
      exchange: seed.exchange,
      currency: seed.currency,
      assetType: seed.assetType,
      marketState:
        seed.assetType === 'crypto' || seed.assetType === 'currency'
          ? 'OPEN'
          : getMarketState(seed.symbol),
      avgVolume: seed.avgVolume,
      marketCap: seed.marketCap,
      peRatio: seed.peRatio,
      eps: seed.eps,
      dividendYield: seed.dividendYield,
      beta: seed.beta,
      sector: seed.sector,
      industry: seed.industry,
      ceo: seed.ceo,
      employees: seed.employees,
      headquarters: seed.headquarters,
      founded: seed.founded,
      website: seed.website,
      description: seed.description,
      peers: seed.peers,
    };
  }

  const nseEntry = NSE_MAP.get(symbol);
  if (nseEntry) {
    return {
      symbol: nseEntry.s,
      name: nseEntry.n,
      exchange: 'NSE',
      currency: 'INR',
      assetType: nseEntry.t,
      marketState: getMarketState(nseEntry.s),
      avgVolume: 0,
      marketCap: null,
      peRatio: null,
      eps: null,
      dividendYield: null,
      beta: null,
      sector: nseEntry.t === 'etf' ? 'ETF' : 'NSE Equities',
      industry: nseEntry.t === 'etf' ? 'NSE Listed ETF' : 'NSE Listed Equity',
      ceo: '—',
      employees: null,
      headquarters: 'India',
      founded: '—',
      website: 'https://www.nseindia.com',
      description: `${nseEntry.n} (${nseEntry.s}) is listed on the National Stock Exchange of India (NSE).`,
      peers: nseEntry.t === 'etf' ? ['NIFTYBEES.NS', 'BANKBEES.NS', 'GOLDBEES.NS', '^NSEI'] : ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', '^NSEI'],
    };
  }

  const isIndian = symbol.endsWith('.NS') || symbol.endsWith('.BO') || symbol.startsWith('^NSE') || symbol.startsWith('^BSE');
  return {
    symbol,
    name: symbol,
    exchange: symbol.endsWith('.BO') ? 'BSE' : isIndian ? 'NSE' : 'MARKET',
    currency: isIndian ? 'INR' : 'USD',
    assetType: symbol.startsWith('^') ? 'index' : symbol.endsWith('=X') ? 'currency' : 'stock',
    marketState: getMarketState(symbol),
    avgVolume: 0,
    marketCap: null,
    peRatio: null,
    eps: null,
    dividendYield: null,
    beta: null,
    sector: isIndian ? 'Indian Equities' : 'Equities',
    industry: 'Listed Security',
    ceo: '—',
    employees: null,
    headquarters: isIndian ? 'India' : '—',
    founded: '—',
    website: isIndian ? 'https://www.nseindia.com' : 'https://finance.yahoo.com',
    description: `Live market quote for ${symbol}.`,
    peers: isIndian ? ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', '^NSEI'] : ['AAPL', 'MSFT', 'GOOGL'],
  };
}

async function fetchFinnhubQuote(symbol: string): Promise<Partial<QuoteSummary> | null> {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (!apiKey || symbol.startsWith('^') || symbol.includes('=')) return null;

  try {
    const res = await fetch(
      `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(2500), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      c?: number;
      d?: number;
      dp?: number;
      h?: number;
      l?: number;
      o?: number;
      pc?: number;
    };
    if (!data.c || data.c <= 0) return null;
    return {
      price: Number(data.c.toFixed(2)),
      previousClose: Number((data.pc ?? data.c).toFixed(2)),
      change: Number((data.d ?? 0).toFixed(2)),
      changePercent: Number((data.dp ?? 0).toFixed(2)),
      open: Number((data.o ?? data.c).toFixed(2)),
      dayHigh: Number((data.h ?? data.c).toFixed(2)),
      dayLow: Number((data.l ?? data.c).toFixed(2)),
      source: 'live-finnhub',
    };
  } catch {
    return null;
  }
}

async function fetchAlphaVantageQuote(symbol: string): Promise<Partial<QuoteSummary> | null> {
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY?.trim();
  if (!apiKey || symbol.startsWith('^') || symbol.includes('=')) return null;

  const avSymbol = symbol.endsWith('.NS') ? symbol.replace(/\.NS$/i, '.BSE') : symbol;

  try {
    const res = await fetch(
      `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(avSymbol)}&apikey=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(3000), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { 'Global Quote'?: Record<string, string> };
    const q = json['Global Quote'];
    if (!q || !q['05. price']) return null;
    const price = Number(q['05. price']);
    const prevClose = Number(q['08. previous close'] || price);
    const change = Number(q['09. change'] || price - prevClose);
    const pctStr = (q['10. change percent'] || '0%').replace('%', '');
    return {
      price: Number(price.toFixed(2)),
      previousClose: Number(prevClose.toFixed(2)),
      change: Number(change.toFixed(2)),
      changePercent: Number(Number(pctStr).toFixed(2)),
      open: Number(Number(q['02. open'] || price).toFixed(2)),
      dayHigh: Number(Number(q['03. high'] || price).toFixed(2)),
      dayLow: Number(Number(q['04. low'] || price).toFixed(2)),
      volume: Number(q['06. volume'] || 0),
      source: 'live-alphavantage',
    };
  } catch {
    return null;
  }
}

async function fetchYahooChart(
  symbol: string,
  timeframe: Timeframe
): Promise<{ quotePatch: Partial<QuoteSummary>; chart: ChartPoint[] } | null> {
  const { range, interval } = YAHOO_RANGE_MAP[timeframe];
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            shortName?: string;
            longName?: string;
            exchangeName?: string;
            currency?: string;
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            regularMarketVolume?: number;
            fiftyTwoWeekHigh?: number;
            fiftyTwoWeekLow?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = payload.chart?.result?.[0];
    const meta = result?.meta;
    const price = meta?.regularMarketPrice;
    if (!result || !meta || price === undefined || !Number.isFinite(price)) return null;

    const prevClose = meta.previousClose ?? meta.chartPreviousClose ?? price;
    const decimals = price < 5 ? 4 : 2;
    const change = Number((price - prevClose).toFixed(decimals));
    const changePercent = prevClose ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    const timestamps = result.timestamp ?? [];
    const ohlc = result.indicators?.quote?.[0];
    const chart: ChartPoint[] = [];

    for (let i = 0; i < timestamps.length; i++) {
      const closeVal = ohlc?.close?.[i];
      if (closeVal === null || closeVal === undefined || !Number.isFinite(closeVal)) continue;
      chart.push({
        timestamp: timestamps[i] * 1000,
        label: formatYahooTimestamp(timestamps[i], timeframe),
        open: Number((ohlc?.open?.[i] ?? closeVal).toFixed(decimals)),
        high: Number((ohlc?.high?.[i] ?? closeVal).toFixed(decimals)),
        low: Number((ohlc?.low?.[i] ?? closeVal).toFixed(decimals)),
        close: Number(closeVal.toFixed(decimals)),
        volume: Math.round(ohlc?.volume?.[i] ?? 0),
      });
    }

    const firstOpen = ohlc?.open?.find((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
    const chartHigh = chart.length > 0 ? Math.max(...chart.map((c) => c.high)) : price;
    const chartLow = chart.length > 0 ? Math.min(...chart.map((c) => c.low)) : price;

    const quotePatch: Partial<QuoteSummary> = {
      name: meta.longName || meta.shortName,
      exchange: meta.exchangeName,
      currency: meta.currency,
      price: Number(price.toFixed(decimals)),
      previousClose: Number(prevClose.toFixed(decimals)),
      open: Number((firstOpen ?? price).toFixed(decimals)),
      change,
      changePercent,
      dayHigh: Number((meta.regularMarketDayHigh ?? chartHigh).toFixed(decimals)),
      dayLow: Number((meta.regularMarketDayLow ?? chartLow).toFixed(decimals)),
      yearHigh: Number((meta.fiftyTwoWeekHigh ?? chartHigh).toFixed(decimals)),
      yearLow: Number((meta.fiftyTwoWeekLow ?? chartLow).toFixed(decimals)),
      volume: meta.regularMarketVolume ?? 0,
      source: 'live-yahoo',
    };

    return { quotePatch, chart };
  } catch {
    return null;
  }
}

function buildLiveQuoteObject(symbol: string, patch: Partial<QuoteSummary>): QuoteSummary {
  const defaults = inferAssetDefaults(symbol);
  const price = patch.price ?? 0;
  const cleaned = Object.fromEntries(
    Object.entries(patch).filter(([, v]) => v !== undefined)
  ) as Partial<QuoteSummary>;

  return {
    ...defaults,
    price,
    previousClose: patch.previousClose ?? price,
    change: patch.change ?? 0,
    changePercent: patch.changePercent ?? 0,
    open: patch.open ?? price,
    dayHigh: patch.dayHigh ?? price,
    dayLow: patch.dayLow ?? price,
    yearHigh: patch.yearHigh ?? price,
    yearLow: patch.yearLow ?? price,
    volume: patch.volume ?? 0,
    source: patch.source ?? 'live-yahoo',
    updatedAt: new Date().toISOString(),
    ...cleaned,
  };
}

export async function getQuote(
  rawSymbol: string,
  allowAlphaVantage = false
): Promise<QuoteSummary | null> {
  const mfCode = extractMfSchemeCode(rawSymbol);
  if (mfCode) {
    const mfSymbol = formatMfSymbol(mfCode);
    const cacheKey = `quote:${mfSymbol}`;
    const cached = getCached<QuoteSummary>(cacheKey);
    if (cached) return cached;

    const mfRes = await fetchMutualFundDetail(mfCode, '1D');
    if (mfRes) {
      return setCached(cacheKey, mfRes.quote, QUOTE_TTL_MS);
    }
    return null;
  }

  const symbol = resolveNseSymbol(rawSymbol);
  const cacheKey = `quote:${symbol}`;
  const cached = getCached<QuoteSummary>(cacheKey);
  if (cached) return cached;

  const finnhubPatch = await fetchFinnhubQuote(symbol);
  if (finnhubPatch) {
    return setCached(cacheKey, buildLiveQuoteObject(symbol, finnhubPatch), QUOTE_TTL_MS);
  }

  const yahooRes = await fetchYahooChart(symbol, '1D');
  if (yahooRes) {
    return setCached(cacheKey, buildLiveQuoteObject(symbol, yahooRes.quotePatch), QUOTE_TTL_MS);
  }

  if (allowAlphaVantage) {
    const avPatch = await fetchAlphaVantageQuote(symbol);
    if (avPatch) {
      return setCached(cacheKey, buildLiveQuoteObject(symbol, avPatch), QUOTE_TTL_MS);
    }
  }

  return null;
}

export async function getStockDetail(
  rawSymbol: string,
  timeframe: Timeframe = '1D'
): Promise<StockDetailResponse | null> {
  const mfCode = extractMfSchemeCode(rawSymbol);
  const symbol = mfCode ? formatMfSymbol(mfCode) : resolveNseSymbol(rawSymbol);
  const cacheKey = `detail:${symbol}:${timeframe}`;
  const cached = getCached<StockDetailResponse>(cacheKey);
  if (cached) return cached;

  let quote: QuoteSummary | null = null;
  let chart: ChartPoint[] = [];

  if (mfCode) {
    const mfRes = await fetchMutualFundDetail(mfCode, timeframe);
    if (mfRes) {
      quote = mfRes.quote;
      chart = mfRes.chart;
    }
  } else {
    const yahoo = await fetchYahooChart(symbol, timeframe);
    if (yahoo) {
      quote = buildLiveQuoteObject(symbol, yahoo.quotePatch);
      chart = yahoo.chart;
    } else {
      quote = await getQuote(symbol, true);
    }
  }

  if (!quote) return null;

  const peerSymbols = quote.peers.slice(0, 4);
  const [peerResults, news] = await Promise.all([
    Promise.all(peerSymbols.map((p) => getQuote(p, false))),
    fetchLiveMarketNews(symbol),
  ]);

  const peers = peerResults.filter((p): p is QuoteSummary => p !== null);

  return setCached(
    cacheKey,
    {
      quote,
      chart,
      timeframe,
      peers,
      news,
    },
    CHART_TTL_MS
  );
}

export async function getMarketOverview(): Promise<MarketOverviewResponse> {
  const cacheKey = 'overview:live';
  const cached = getCached<MarketOverviewResponse>(cacheKey);
  if (cached) return cached;

  const indexSeeds = SEED_ASSETS.filter((a) => a.region !== undefined);
  const stockSeeds = SEED_ASSETS.filter(
    (a) => (a.assetType === 'stock' || a.assetType === 'etf') && a.currency === 'INR'
  );

  const popularEtfSymbols = [
    'NIFTYBEES.NS',
    'JUNIORBEES.NS',
    'BANKBEES.NS',
    'GOLDBEES.NS',
    'SILVERBEES.NS',
    'ITBEES.NS',
    'CPSEETF.NS',
    'LIQUIDBEES.NS',
  ];

  const [indexResults, stockResults, etfResults, mfResults, news] = await Promise.all([
    Promise.all(
      indexSeeds.map(async (seed) => {
        const yahoo = await fetchYahooChart(seed.symbol, '1D');
        if (!yahoo) return null;
        const quote = buildLiveQuoteObject(seed.symbol, yahoo.quotePatch);
        const sparkline = yahoo.chart
          .filter((_, i) => i % Math.max(1, Math.floor(yahoo.chart.length / 18)) === 0)
          .map((p) => p.close);
        const item: MarketIndexItem = {
          symbol: quote.symbol,
          name: quote.name,
          shortName: seed.shortName ?? quote.name,
          region: seed.region ?? 'India',
          price: quote.price,
          change: quote.change,
          changePercent: quote.changePercent,
          currency: quote.currency,
          sparkline: sparkline.length >= 2 ? sparkline : [quote.previousClose, quote.price],
          source: quote.source,
        };
        return item;
      })
    ),
    Promise.all(stockSeeds.map((s) => getQuote(s.symbol, false))),
    Promise.all(popularEtfSymbols.map((sym) => getQuote(sym, false))),
    Promise.all(POPULAR_MUTUAL_FUNDS.map((f) => getQuote(f.symbol, false))),
    fetchLiveMarketNews(),
  ]);

  const indices = indexResults.filter((i): i is MarketIndexItem => i !== null);
  const stockQuotes = stockResults.filter((q): q is QuoteSummary => q !== null);
  const etfs = etfResults.filter((q): q is QuoteSummary => q !== null);
  const mutualFunds = mfResults.filter((q): q is QuoteSummary => q !== null);

  const equitiesOnly = stockQuotes.filter((q) => q.assetType === 'stock');
  const mostActive = [...equitiesOnly].sort((a, b) => b.volume - a.volume).slice(0, 6);
  const gainers = [...equitiesOnly].sort((a, b) => b.changePercent - a.changePercent).slice(0, 6);
  const losers = [...equitiesOnly].sort((a, b) => a.changePercent - b.changePercent).slice(0, 6);

  const featuredSymbols = [
    'RELIANCE.NS',
    'TCS.NS',
    'HDFCBANK.NS',
    'INFY.NS',
    'ICICIBANK.NS',
    'TMPV.NS',
    'SBIN.NS',
    'ETERNAL.NS',
  ];
  const allQuotesMap = new Map(stockQuotes.map((q) => [q.symbol, q]));
  const featuredQuotes = featuredSymbols
    .map((s) => allQuotesMap.get(s))
    .filter((q): q is QuoteSummary => Boolean(q));

  const source: DataSource = indices[0]?.source ?? stockQuotes[0]?.source ?? 'live-yahoo';
  const hasLiveApiKey = Boolean(
    process.env.FINNHUB_API_KEY?.trim() || process.env.ALPHA_VANTAGE_API_KEY?.trim()
  );

  return setCached(
    cacheKey,
    {
      indices,
      mostActive,
      gainers,
      losers,
      etfs,
      mutualFunds,
      featuredQuotes,
      news,
      source,
      hasLiveApiKey,
      updatedAt: new Date().toISOString(),
    },
    QUOTE_TTL_MS
  );
}

export async function searchSymbols(query: string): Promise<SearchResultItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) {
    const baseItems: SearchResultItem[] = SEED_ASSETS.slice(0, 7).map((a) => ({
      symbol: a.symbol,
      name: a.name,
      exchange: a.exchange,
      assetType: a.assetType,
    }));
    const mfItems = await searchMutualFunds('', 4);
    return [...baseItems, ...mfItems];
  }

  const mfPromise = q.length >= 2 ? searchMutualFunds(query, 8) : Promise.resolve([]);

  const scored: Array<{ score: number; item: SearchResultItem }> = [];
  const seen = new Set<string>();

  // 1. Curated indices, FX, crypto, futures & featured blue chips
  for (const a of SEED_ASSETS) {
    const symLower = a.symbol.toLowerCase();
    const baseSym = symLower.replace(/\.(ns|bo)$/i, '');
    const nameLower = a.name.toLowerCase();
    const shortLower = (a.shortName ?? '').toLowerCase();

    let score = 0;
    if (symLower === q || baseSym === q) score = 1000;
    else if (baseSym.startsWith(q) || symLower.startsWith(q)) score = 700;
    else if (nameLower.startsWith(q) || shortLower.startsWith(q)) score = 500;
    else if (symLower.includes(q) || nameLower.includes(q) || shortLower.includes(q)) score = 300;

    if (score > 0) {
      seen.add(a.symbol);
      scored.push({
        score: score + 20, // Slight boost for featured assets
        item: {
          symbol: a.symbol,
          name: a.name,
          exchange: a.exchange,
          assetType: a.assetType,
        },
      });
    }
  }

  // 2. Complete NSE Equity (2,642) & NSE ETF (368) Master Catalog
  for (const entry of NSE_CATALOG) {
    if (seen.has(entry.s)) continue;
    const symLower = entry.s.toLowerCase();
    const baseSym = symLower.replace(/\.ns$/, '');
    const nameLower = entry.n.toLowerCase();

    let score = 0;
    if (symLower === q || baseSym === q) score = 1000;
    else if (baseSym.startsWith(q) || symLower.startsWith(q)) score = 700;
    else if (nameLower.startsWith(q)) score = 500;
    else if (baseSym.includes(q) || nameLower.includes(q)) score = 250;

    if (score > 0) {
      seen.add(entry.s);
      scored.push({
        score,
        item: {
          symbol: entry.s,
          name: entry.n,
          exchange: 'NSE',
          assetType: entry.t,
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.symbol.localeCompare(b.item.symbol));
  const equityResults = scored.slice(0, 14).map((s) => s.item);
  const mfResults = await mfPromise;
  const results = [...equityResults];

  for (const mf of mfResults) {
    if (!seen.has(mf.symbol)) {
      seen.add(mf.symbol);
      results.push(mf);
    }
  }

  const mfCode = extractMfSchemeCode(query);
  const resolvedUpper = mfCode ? formatMfSymbol(mfCode) : resolveNseSymbol(query);
  if (/^[A-Z0-9.\-^=]{1,14}$/.test(resolvedUpper) && !seen.has(resolvedUpper)) {
    results.push({
      symbol: resolvedUpper,
      name: `Look up live quote for "${resolvedUpper}"`,
      exchange: mfCode
        ? 'AMFI'
        : resolvedUpper.endsWith('.NS')
        ? 'NSE'
        : resolvedUpper.endsWith('.BO')
        ? 'BSE'
        : 'MARKET',
      assetType: mfCode ? 'mutualfund' : 'stock',
    });
  }

  return results;
}
