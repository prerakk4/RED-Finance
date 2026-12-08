import { SEED_ASSETS, SEED_MAP } from './market-universe';
import {
  buildSimulatedChart,
  buildSimulatedNews,
  buildSimulatedQuote,
} from './simulated-engine';
import type {
  ChartPoint,
  DataSource,
  MarketIndexItem,
  MarketOverviewResponse,
  NewsItem,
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
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  if (timeframe === '5D') {
    return date.toLocaleDateString('en-US', { weekday: 'short', hour: 'numeric' });
  }
  if (timeframe === '1M' || timeframe === '6M' || timeframe === 'YTD') {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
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

  // Alpha Vantage uses .BSE for Indian equities rather than .NS
  const avSymbol = symbol.endsWith('.NS') ? symbol.replace(/\.NS$/i, '.BSE') : symbol;

  try {
    const res = await fetch(
      `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(avSymbol)}&apikey=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(2800), cache: 'no-store' }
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
      signal: AbortSignal.timeout(2200),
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

    const quotePatch: Partial<QuoteSummary> = {
      name: meta.longName || meta.shortName,
      exchange: meta.exchangeName,
      currency: meta.currency,
      price: Number(price.toFixed(decimals)),
      previousClose: Number(prevClose.toFixed(decimals)),
      open: firstOpen !== undefined ? Number(firstOpen.toFixed(decimals)) : undefined,
      change,
      changePercent,
      dayHigh: meta.regularMarketDayHigh ? Number(meta.regularMarketDayHigh.toFixed(decimals)) : undefined,
      dayLow: meta.regularMarketDayLow ? Number(meta.regularMarketDayLow.toFixed(decimals)) : undefined,
      yearHigh: meta.fiftyTwoWeekHigh ? Number(meta.fiftyTwoWeekHigh.toFixed(decimals)) : undefined,
      yearLow: meta.fiftyTwoWeekLow ? Number(meta.fiftyTwoWeekLow.toFixed(decimals)) : undefined,
      volume: meta.regularMarketVolume ?? undefined,
      source: 'live-yahoo',
    };

    return { quotePatch, chart };
  } catch {
    return null;
  }
}

export async function getQuote(
  rawSymbol: string,
  preferLive = true,
  allowAlphaVantage = false
): Promise<QuoteSummary> {
  const symbol = rawSymbol.toUpperCase().trim();
  const cacheKey = `quote:${symbol}:${preferLive ? 'live' : 'sim'}`;
  const cached = getCached<QuoteSummary>(cacheKey);
  if (cached) return cached;

  const base = buildSimulatedQuote(symbol);
  if (!preferLive) {
    return setCached(cacheKey, base, QUOTE_TTL_MS);
  }

  // Cascade: Finnhub -> Yahoo (supports NSE/BSE & global) -> Alpha Vantage (single-quote fallback) -> Simulated
  const finnhubPatch = await fetchFinnhubQuote(symbol);
  if (finnhubPatch) {
    return setCached(
      cacheKey,
      { ...base, ...finnhubPatch, updatedAt: new Date().toISOString() },
      QUOTE_TTL_MS
    );
  }

  const yahooRes = await fetchYahooChart(symbol, '1D');
  if (yahooRes) {
    const cleaned = Object.fromEntries(
      Object.entries(yahooRes.quotePatch).filter(([, v]) => v !== undefined)
    ) as Partial<QuoteSummary>;
    return setCached(
      cacheKey,
      { ...base, ...cleaned, updatedAt: new Date().toISOString() },
      QUOTE_TTL_MS
    );
  }

  if (allowAlphaVantage) {
    const avPatch = await fetchAlphaVantageQuote(symbol);
    if (avPatch) {
      return setCached(
        cacheKey,
        { ...base, ...avPatch, updatedAt: new Date().toISOString() },
        QUOTE_TTL_MS
      );
    }
  }

  return setCached(cacheKey, base, QUOTE_TTL_MS);
}

export async function getStockDetail(
  rawSymbol: string,
  timeframe: Timeframe = '1D',
  preferLive = true
): Promise<StockDetailResponse> {
  const symbol = rawSymbol.toUpperCase().trim();
  const cacheKey = `detail:${symbol}:${timeframe}:${preferLive ? 'live' : 'sim'}`;
  const cached = getCached<StockDetailResponse>(cacheKey);
  if (cached) return cached;

  let quote = await getQuote(symbol, preferLive, true);
  let chart: ChartPoint[] | null = null;

  if (preferLive) {
    const yahoo = await fetchYahooChart(symbol, timeframe);
    if (yahoo && yahoo.chart.length >= 2) {
      chart = yahoo.chart;
      if (quote.source === 'simulated') {
        const cleaned = Object.fromEntries(
          Object.entries(yahoo.quotePatch).filter(([, v]) => v !== undefined)
        ) as Partial<QuoteSummary>;
        quote = { ...quote, ...cleaned, updatedAt: new Date().toISOString() };
      }
    }
  }

  if (!chart || chart.length < 2) {
    chart = buildSimulatedChart(
      symbol,
      timeframe,
      quote.price,
      quote.previousClose,
      quote.avgVolume || 20000000
    );
  }

  const peerSymbols = quote.peers.slice(0, 4);
  const peers = await Promise.all(peerSymbols.map((p) => getQuote(p, preferLive)));
  const news: NewsItem[] = buildSimulatedNews(symbol);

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

export async function getMarketOverview(preferLive = true): Promise<MarketOverviewResponse> {
  const cacheKey = `overview:${preferLive ? 'live' : 'sim'}`;
  const cached = getCached<MarketOverviewResponse>(cacheKey);
  if (cached) return cached;

  const indexSeeds = SEED_ASSETS.filter((a) => a.region !== undefined);
  const stockSeeds = SEED_ASSETS.filter(
    (a) => (a.assetType === 'stock' || a.assetType === 'etf') && a.currency === 'INR'
  );

  const [indexQuotes, stockQuotes] = await Promise.all([
    Promise.all(indexSeeds.map((s) => getQuote(s.symbol, preferLive))),
    Promise.all(stockSeeds.map((s) => getQuote(s.symbol, preferLive))),
  ]);

  const indices: MarketIndexItem[] = indexQuotes.map((q, idx) => {
    const seed = indexSeeds[idx];
    const pts = buildSimulatedChart(q.symbol, '1D', q.price, q.previousClose, q.avgVolume);
    return {
      symbol: q.symbol,
      name: q.name,
      shortName: seed.shortName ?? q.name,
      region: seed.region ?? 'India',
      price: q.price,
      change: q.change,
      changePercent: q.changePercent,
      currency: q.currency,
      sparkline: pts.filter((_, i) => i % 4 === 0).map((p) => p.close),
      source: q.source,
    };
  });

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
  const allQuotesMap = new Map([...indexQuotes, ...stockQuotes].map((q) => [q.symbol, q]));
  const featuredQuotes = featuredSymbols
    .map((s) => allQuotesMap.get(s))
    .filter((q): q is QuoteSummary => Boolean(q));

  const liveSource = [...indexQuotes, ...stockQuotes].find((q) => q.source !== 'simulated')?.source;
  const source: DataSource = liveSource ?? 'simulated';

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
      featuredQuotes,
      news: buildSimulatedNews(),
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
    return SEED_ASSETS.slice(0, 8).map((a) => ({
      symbol: a.symbol,
      name: a.name,
      exchange: a.exchange,
      assetType: a.assetType,
      price: a.basePrice,
      changePercent: Number((((a.basePrice - a.prevClose) / a.prevClose) * 100).toFixed(2)),
    }));
  }

  const localMatches: SearchResultItem[] = SEED_ASSETS.filter(
    (a) =>
      a.symbol.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      (a.shortName?.toLowerCase().includes(q) ?? false) ||
      a.sector.toLowerCase().includes(q)
  )
    .slice(0, 10)
    .map((a) => ({
      symbol: a.symbol,
      name: a.name,
      exchange: a.exchange,
      assetType: a.assetType,
      price: a.basePrice,
      changePercent: Number((((a.basePrice - a.prevClose) / a.prevClose) * 100).toFixed(2)),
    }));

  // If query looks like a ticker not in SEED_MAP, offer direct lookup option at the end
  const upper = query.trim().toUpperCase();
  if (/^[A-Z0-9.\-^=]{1,10}$/.test(upper) && !SEED_MAP.has(upper)) {
    const existsInLocal = localMatches.some((m) => m.symbol === upper);
    if (!existsInLocal) {
      localMatches.push({
        symbol: upper,
        name: `Look up "${upper}" quote`,
        exchange: 'MARKET',
        assetType: 'stock',
      });
    }
  }

  return localMatches;
}
