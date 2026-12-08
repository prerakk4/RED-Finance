import nseCatalogRaw from './nse-catalog.json';

export interface NseCatalogEntry {
  s: string;
  n: string;
  t: 'stock' | 'etf';
}

export const NSE_CATALOG = nseCatalogRaw as NseCatalogEntry[];

export const NSE_MAP = new Map<string, NseCatalogEntry>(
  NSE_CATALOG.map((entry) => [entry.s.toUpperCase(), entry])
);

export function resolveNseSymbol(rawSymbol: string): string {
  const upper = rawSymbol.toUpperCase().trim();
  if (!upper) return upper;
  if (NSE_MAP.has(upper)) return upper;
  if (!upper.includes('.') && !upper.startsWith('^') && !upper.includes('=') && !upper.includes('-')) {
    const withNs = `${upper}.NS`;
    if (NSE_MAP.has(withNs)) return withNs;
  }
  return upper;
}
