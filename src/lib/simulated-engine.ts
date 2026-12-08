import { SEED_ASSETS, SEED_MAP, type SeedAsset } from './market-universe';
import type { ChartPoint, NewsItem, QuoteSummary, Timeframe } from './types';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
}

function isIndianSymbol(symbol: string): boolean {
  const upper = symbol.toUpperCase();
  return (
    upper.endsWith('.NS') ||
    upper.endsWith('.BO') ||
    upper === '^NSEI' ||
    upper === '^BSESN' ||
    upper === '^NSEBANK' ||
    upper === '^CNXIT'
  );
}

export function getMarketState(symbol = '^NSEI'): QuoteSummary['marketState'] {
  const now = new Date();
  const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return 'CLOSED';

  if (isIndianSymbol(symbol)) {
    // NSE / BSE regular hours: 09:15 - 15:30 IST = 03:45 - 10:00 UTC
    if (utcHour >= 3.75 && utcHour < 10.0) return 'OPEN';
    if (utcHour >= 3.5 && utcHour < 3.75) return 'PRE';
    if (utcHour >= 10.0 && utcHour < 10.5) return 'POST';
    return 'CLOSED';
  }

  // Approx US market hours in UTC (14:30 - 21:00)
  if (utcHour >= 14.5 && utcHour < 21) return 'OPEN';
  if (utcHour >= 9 && utcHour < 14.5) return 'PRE';
  if (utcHour >= 21 || utcHour < 1) return 'POST';
  return 'CLOSED';
}

export function synthesizeSeedForUnknownSymbol(rawSymbol: string): SeedAsset {
  const symbol = rawSymbol.toUpperCase().trim();
  const h = hashString(symbol);
  const indian = isIndianSymbol(symbol);
  const basePrice = indian ? 150 + (h % 2400) + ((h % 95) / 100) : 25 + (h % 420) + ((h % 97) / 100);
  const deltaPct = (((h % 700) - 320) / 10000);
  const prevClose = Number((basePrice / (1 + deltaPct)).toFixed(2));
  const cleanName = symbol.replace(/\.(NS|BO)$/i, '');

  return {
    symbol,
    name: indian ? `${cleanName} Limited` : `${cleanName} Holdings Corp.`,
    exchange: symbol.endsWith('.BO') ? 'BSE' : indian ? 'NSE' : h % 2 === 0 ? 'NASDAQ' : 'NYSE',
    currency: indian ? 'INR' : 'USD',
    assetType: 'stock',
    basePrice: Number(basePrice.toFixed(2)),
    prevClose,
    yearHigh: Number((basePrice * 1.24).toFixed(2)),
    yearLow: Number((basePrice * 0.68).toFixed(2)),
    avgVolume: 1500000 + (h % 12000000),
    marketCap: Math.round(basePrice * (180000000 + (h % 700000000))),
    peRatio: Number((14 + (h % 38) + ((h % 10) / 10)).toFixed(2)),
    eps: Number((basePrice / (16 + (h % 25))).toFixed(2)),
    dividendYield: h % 3 === 0 ? Number(((h % 280) / 100).toFixed(2)) : null,
    beta: Number((0.75 + ((h % 130) / 100)).toFixed(2)),
    sector: indian ? 'Indian Equities' : 'Technology',
    industry: indian ? 'NSE/BSE Listed Equity' : 'Diversified Equities',
    ceo: 'Executive Leadership',
    employees: 8000 + (h % 45000),
    headquarters: indian ? 'Mumbai, India' : 'United States',
    founded: String(1985 + (h % 35)),
    website: indian ? 'https://www.nseindia.com' : `https://finance.example.com/quote/${encodeURIComponent(symbol)}`,
    description: `${symbol} is tracked with live exchange lookup and simulated fallback mode.`,
    peers: indian ? ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', '^NSEI'] : ['AAPL', 'MSFT', 'GOOGL'],
  };
}

export function buildSimulatedQuote(rawSymbol: string): QuoteSummary {
  const symbol = rawSymbol.toUpperCase().trim();
  const seed = SEED_MAP.get(symbol) ?? synthesizeSeedForUnknownSymbol(symbol);
  const bucket = Math.floor(Date.now() / 6000);
  const rng = createPrng(hashString(`${symbol}:${bucket}`));
  const volatility = seed.assetType === 'crypto' ? 0.0035 : seed.assetType === 'currency' ? 0.0008 : 0.0022;
  const microMove = (rng() - 0.5) * 2 * volatility;
  const decimals = seed.basePrice < 5 ? 4 : 2;
  const price = Number((seed.basePrice * (1 + microMove)).toFixed(decimals));
  const change = Number((price - seed.prevClose).toFixed(decimals));
  const changePercent = Number(((change / seed.prevClose) * 100).toFixed(2));

  const spread = Math.max(Math.abs(change) * 1.35, seed.basePrice * 0.008);
  const open = Number((seed.prevClose * (1 + (rng() - 0.5) * 0.004)).toFixed(decimals));
  const dayHigh = Number(Math.max(price, open, seed.prevClose + spread * 0.65).toFixed(decimals));
  const dayLow = Number(Math.min(price, open, seed.prevClose - spread * 0.45).toFixed(decimals));

  const marketState =
    seed.assetType === 'crypto' || seed.assetType === 'currency' ? 'OPEN' : getMarketState(seed.symbol);

  const afterHoursDelta =
    seed.assetType === 'stock' && !isIndianSymbol(seed.symbol) ? (rng() - 0.48) * 0.005 * price : 0;
  const afterHoursPrice =
    seed.assetType === 'stock' && !isIndianSymbol(seed.symbol) && marketState !== 'OPEN'
      ? Number((price + afterHoursDelta).toFixed(2))
      : undefined;

  return {
    symbol: seed.symbol,
    name: seed.name,
    exchange: seed.exchange,
    currency: seed.currency,
    assetType: seed.assetType,
    price,
    previousClose: seed.prevClose,
    change,
    changePercent,
    afterHoursPrice,
    afterHoursChange: afterHoursPrice !== undefined ? Number((afterHoursPrice - price).toFixed(2)) : undefined,
    afterHoursChangePercent:
      afterHoursPrice !== undefined ? Number((((afterHoursPrice - price) / price) * 100).toFixed(2)) : undefined,
    marketState,
    open,
    dayHigh,
    dayLow,
    yearHigh: Math.max(seed.yearHigh, dayHigh),
    yearLow: Math.min(seed.yearLow, dayLow),
    volume: Math.round(seed.avgVolume * (0.78 + rng() * 0.44)),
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
    source: 'simulated',
    updatedAt: new Date().toISOString(),
  };
}

const TIMEFRAME_META: Record<
  Timeframe,
  { points: number; spanMs: number; volatility: number; driftScale: number }
> = {
  '1D': { points: 78, spanMs: 6.25 * 3600 * 1000, volatility: 0.0026, driftScale: 0 },
  '5D': { points: 75, spanMs: 5 * 24 * 3600 * 1000, volatility: 0.006, driftScale: 0.015 },
  '1M': { points: 62, spanMs: 30 * 24 * 3600 * 1000, volatility: 0.011, driftScale: 0.04 },
  '6M': { points: 90, spanMs: 180 * 24 * 3600 * 1000, volatility: 0.017, driftScale: 0.14 },
  YTD: { points: 85, spanMs: 240 * 24 * 3600 * 1000, volatility: 0.018, driftScale: 0.19 },
  '1Y': { points: 104, spanMs: 365 * 24 * 3600 * 1000, volatility: 0.02, driftScale: 0.28 },
  '5Y': { points: 120, spanMs: 5 * 365 * 24 * 3600 * 1000, volatility: 0.032, driftScale: 0.85 },
  MAX: { points: 140, spanMs: 10 * 365 * 24 * 3600 * 1000, volatility: 0.042, driftScale: 1.6 },
};

function formatChartLabel(ts: number, timeframe: Timeframe): string {
  const date = new Date(ts);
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

export function buildSimulatedChart(
  symbol: string,
  timeframe: Timeframe,
  currentPrice: number,
  previousClose: number,
  avgVolume = 10000000
): ChartPoint[] {
  const meta = TIMEFRAME_META[timeframe];
  const rng = createPrng(hashString(`${symbol.toUpperCase()}:${timeframe}:series`));
  const now = Date.now();
  const startTime = now - meta.spanMs;
  const stepMs = meta.spanMs / (meta.points - 1);
  const decimals = currentPrice < 5 ? 4 : 2;

  const seed = SEED_MAP.get(symbol.toUpperCase());
  const biasSign = seed && seed.basePrice >= seed.prevClose ? 1 : -1;
  const startPrice =
    timeframe === '1D'
      ? previousClose
      : currentPrice / (1 + biasSign * meta.driftScale * (0.4 + rng() * 0.6));

  const raw: number[] = [startPrice];
  for (let i = 1; i < meta.points; i++) {
    const prev = raw[i - 1];
    const shock = (rng() - 0.49) * meta.volatility * prev;
    raw.push(Math.max(0.01, prev + shock));
  }

  const endRaw = raw[raw.length - 1];
  const adjustment = currentPrice - endRaw;

  const points: ChartPoint[] = [];
  for (let i = 0; i < meta.points; i++) {
    const progress = i / (meta.points - 1);
    const close = Number((raw[i] + adjustment * progress).toFixed(decimals));
    const prevClosePt = i === 0 ? close : points[i - 1].close;
    const wick = Math.max(close * meta.volatility * 0.35, 0.01);
    const high = Number((Math.max(close, prevClosePt) + rng() * wick).toFixed(decimals));
    const low = Number(Math.max(0.01, Math.min(close, prevClosePt) - rng() * wick).toFixed(decimals));
    const timestamp = Math.round(startTime + i * stepMs);

    points.push({
      timestamp,
      label: formatChartLabel(timestamp, timeframe),
      open: prevClosePt,
      high,
      low,
      close,
      volume: Math.round((avgVolume / meta.points) * (0.5 + rng() * 1.1)),
    });
  }

  return points;
}

const HEADLINES: Array<{
  title: string;
  publisher: string;
  symbols: string[];
  sentiment: NewsItem['sentiment'];
  summary: string;
  hoursAgo: number;
}> = [
  {
    title: 'NIFTY 50 & SENSEX climb as banking and IT heavyweights attract steady domestic institutional flows',
    publisher: 'The Economic Times',
    symbols: ['^NSEI', '^BSESN', '^NSEBANK', 'HDFCBANK.NS'],
    sentiment: 'positive',
    summary:
      'Benchmark Indian indices traded higher in morning NSE deals with private banks and large-cap technology counters leading the breadth.',
    hoursAgo: 1,
  },
  {
    title: 'TCS & Infosys gain on upbeat US BFSI deal pipeline and enterprise AI adoption',
    publisher: 'Mint',
    symbols: ['TCS.NS', 'INFY.NS', 'WIPRO.NS', '^CNXIT'],
    sentiment: 'positive',
    summary:
      'NIFTY IT rose over 1% after brokerage upgrades cited improving discretionary tech spending and stronger cloud transformation bookings.',
    hoursAgo: 2,
  },
  {
    title: 'Reliance Industries advances on Jio ARPU expansion and retail margin momentum',
    publisher: 'Moneycontrol',
    symbols: ['RELIANCE.NS', 'BHARTIARTL.NS', '^NSEI'],
    sentiment: 'positive',
    summary:
      'Telecom tariff flow-through and steady Reliance Retail store additions supported heavyweight buying on Dalal Street.',
    hoursAgo: 3,
  },
  {
    title: 'Tata Motors PV & Eternal see brisk NSE volumes amid EV rollout and quick-commerce scale-up',
    publisher: 'CNBC-TV18',
    symbols: ['TMPV.NS', 'TMCV.NS', 'ETERNAL.NS', 'MARUTI.NS'],
    sentiment: 'positive',
    summary:
      'Auto and new-age consumer tech stocks remained among the most actively traded names as investors tracked festive order trends.',
    hoursAgo: 4,
  },
  {
    title: 'HDFC Bank, ICICI Bank & SBI steady ahead of RBI liquidity commentary and credit growth update',
    publisher: 'Business Standard',
    symbols: ['HDFCBANK.NS', 'ICICIBANK.NS', 'SBIN.NS', '^NSEBANK'],
    sentiment: 'neutral',
    summary:
      'NIFTY Bank consolidated near record territory as lenders balanced healthy loan demand with deposit mobilization rates.',
    hoursAgo: 5,
  },
  {
    title: 'FMCG majors ITC and Hindustan Unilever trade subdued on rural volume watch and input cost trends',
    publisher: 'NDTV Profit',
    symbols: ['ITC.NS', 'HINDUNILVR.NS', 'SUNPHARMA.NS'],
    sentiment: 'negative',
    summary:
      'Defensive consumer staples lagged broader cyclicals while investors awaited quarterly urban and rural demand commentary.',
    hoursAgo: 7,
  },
  {
    title: 'Larsen & Toubro and Adani Enterprises rise on airport, grid & capital expenditure order wins',
    publisher: 'Financial Express',
    symbols: ['LT.NS', 'ADANIENT.NS', '^BSESN'],
    sentiment: 'positive',
    summary:
      'Infrastructure and capital goods counters gained momentum following fresh domestic transmission and mobility EPC awards.',
    hoursAgo: 9,
  },
  {
    title: 'Rupee holds steady near 84.72 per US dollar as crude oil eases below $69 a barrel',
    publisher: 'Reuters India',
    symbols: ['USDINR=X', 'CL=F', 'RELIANCE.NS'],
    sentiment: 'neutral',
    summary:
      'Softer Brent and WTI crude prices helped cushion the Indian currency against global dollar strength.',
    hoursAgo: 11,
  },
];

export function buildSimulatedNews(symbol?: string): NewsItem[] {
  const now = Date.now();
  const target = symbol?.toUpperCase().trim();
  const filtered = target
    ? HEADLINES.filter((h) => h.symbols.includes(target))
    : HEADLINES;

  const list = filtered.length > 0 ? filtered : HEADLINES.slice(0, 4);

  return list.map((item, idx) => {
    const publishedMs = now - item.hoursAgo * 3600 * 1000;
    const title =
      target && !item.symbols.includes(target)
        ? `${target} in focus as ${item.title.charAt(0).toLowerCase()}${item.title.slice(1)}`
        : item.title;
    return {
      id: `news-${target || 'india'}-${idx}`,
      title,
      publisher: item.publisher,
      publishedAt: new Date(publishedMs).toISOString(),
      relativeTime: item.hoursAgo === 1 ? '1 hour ago' : `${item.hoursAgo} hours ago`,
      url: `https://news.google.com/search?q=${encodeURIComponent(target || 'Indian stock market NSE')}`,
      relatedSymbols: target && !item.symbols.includes(target) ? [target, ...item.symbols.slice(0, 2)] : item.symbols,
      sentiment: item.sentiment,
      summary: item.summary,
    };
  });
}

export function getAllCuratedSymbols(): string[] {
  return SEED_ASSETS.map((a) => a.symbol);
}
