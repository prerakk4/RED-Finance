export type Timeframe = '1D' | '5D' | '1M' | '6M' | 'YTD' | '1Y' | '5Y' | 'MAX';

export type MarketRegion = 'India' | 'US' | 'Europe' | 'Asia' | 'Currencies' | 'Crypto' | 'Futures';

export type DataSource = 'live-finnhub' | 'live-alphavantage' | 'live-yahoo' | 'live-amfi';

export interface ChartPoint {
  timestamp: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface QuoteSummary {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  assetType: 'stock' | 'index' | 'etf' | 'mutualfund' | 'crypto' | 'currency' | 'commodity';
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  afterHoursPrice?: number;
  afterHoursChange?: number;
  afterHoursChangePercent?: number;
  marketState: 'OPEN' | 'CLOSED' | 'PRE' | 'POST';
  open: number;
  dayHigh: number;
  dayLow: number;
  yearHigh: number;
  yearLow: number;
  volume: number;
  avgVolume: number;
  marketCap: number | null;
  peRatio: number | null;
  eps: number | null;
  dividendYield: number | null;
  beta: number | null;
  sector: string;
  industry: string;
  ceo: string;
  employees: number | null;
  headquarters: string;
  founded: string;
  website: string;
  description: string;
  peers: string[];
  source: DataSource;
  updatedAt: string;
}

export interface MarketIndexItem {
  symbol: string;
  name: string;
  shortName: string;
  region: MarketRegion;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  sparkline: number[];
  source: DataSource;
}

export interface NewsItem {
  id: string;
  title: string;
  publisher: string;
  publishedAt: string;
  relativeTime: string;
  url: string;
  relatedSymbols: string[];
  sentiment: 'positive' | 'negative' | 'neutral';
  summary: string;
}

export interface MarketOverviewResponse {
  indices: MarketIndexItem[];
  mostActive: QuoteSummary[];
  gainers: QuoteSummary[];
  losers: QuoteSummary[];
  etfs: QuoteSummary[];
  mutualFunds: QuoteSummary[];
  featuredQuotes: QuoteSummary[];
  news: NewsItem[];
  source: DataSource;
  hasLiveApiKey: boolean;
  updatedAt: string;
}

export interface StockDetailResponse {
  quote: QuoteSummary;
  chart: ChartPoint[];
  timeframe: Timeframe;
  peers: QuoteSummary[];
  news: NewsItem[];
}

export interface SearchResultItem {
  symbol: string;
  name: string;
  exchange: string;
  assetType: QuoteSummary['assetType'];
  price?: number;
  changePercent?: number;
}

export interface PortfolioHolding {
  id: string;
  symbol: string;
  shares: number;
  avgCost: number;
  addedAt: string;
}

export interface MfHolding {
  id: string;
  symbol: string;
  units: number;
  avgNav: number;
  addedAt: string;
}

export interface WatchlistEntry {
  symbol: string;
  addedAt: string;
}

export interface NamedWatchlist {
  id: string;
  name: string;
  description?: string;
  symbols: string[];
}
