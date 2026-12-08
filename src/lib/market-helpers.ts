import type { NewsItem, QuoteSummary } from './types';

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

  // US market hours in UTC (14:30 - 21:00)
  if (utcHour >= 14.5 && utcHour < 21) return 'OPEN';
  if (utcHour >= 9 && utcHour < 14.5) return 'PRE';
  if (utcHour >= 21 || utcHour < 1) return 'POST';
  return 'CLOSED';
}

interface YahooNewsEntry {
  uuid?: string;
  title?: string;
  publisher?: string;
  link?: string;
  providerPublishTime?: number;
  relatedTickers?: string[];
}

function formatRelativeTime(unixSeconds?: number): string {
  if (!unixSeconds) return 'Recently';
  const diffMins = Math.max(1, Math.floor((Date.now() - unixSeconds * 1000) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export async function fetchLiveMarketNews(symbol?: string): Promise<NewsItem[]> {
  const cleanSym = symbol?.trim().replace(/\.(NS|BO)$/i, '').replace(/^\^/, '');
  const query = cleanSym || 'Nifty';
  try {
    let res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=0&newsCount=8`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      }
    );
    if (!res.ok) return [];
    let data = (await res.json()) as { news?: YahooNewsEntry[] };
    let items = data.news ?? [];

    // Fallback to broad Indian market news if symbol-specific query had 0 headlines
    if (items.length === 0 && cleanSym) {
      res = await fetch(
        'https://query1.finance.yahoo.com/v1/finance/search?q=Nifty&quotesCount=0&newsCount=6',
        {
          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          signal: AbortSignal.timeout(2500),
          cache: 'no-store',
        }
      );
      if (res.ok) {
        data = (await res.json()) as { news?: YahooNewsEntry[] };
        items = data.news ?? [];
      }
    }

    return items
      .filter((n) => n.title && n.link)
      .slice(0, 8)
      .map((n, idx) => ({
        id: n.uuid ?? `yahoo-news-${idx}`,
        title: n.title as string,
        publisher: n.publisher ?? 'Market News',
        publishedAt: n.providerPublishTime
          ? new Date(n.providerPublishTime * 1000).toISOString()
          : new Date().toISOString(),
        relativeTime: formatRelativeTime(n.providerPublishTime),
        url: n.link as string,
        relatedSymbols: (n.relatedTickers ?? (symbol ? [symbol] : ['^NSEI'])).slice(0, 4),
        sentiment: 'neutral',
        summary: '',
      }));
  } catch {
    return [];
  }
}
