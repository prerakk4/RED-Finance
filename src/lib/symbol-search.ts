import type { SearchResultItem } from './types';

export type SymbolResolveMode = 'all' | 'stock' | 'mf';

/**
 * Resolves a user-entered ticker, AMFI scheme code, or fund/company query into a canonical symbol.
 */
export async function resolveInputSymbol(
  rawInput: string,
  mode: SymbolResolveMode = 'all'
): Promise<string> {
  const trimmed = rawInput.trim();
  const upper = trimmed.toUpperCase();
  if (!upper) return '';

  if (mode === 'mf') {
    if (/^MF-\d{5,7}$/.test(upper)) return upper;
    if (/^\d{5,7}$/.test(upper)) return `MF-${upper}`;
  } else if (mode === 'all') {
    if (/^MF-\d{5,7}$/.test(upper)) return upper;
    if (/^\d{6}$/.test(upper)) return `MF-${upper}`;
  }

  if (mode !== 'mf' && (upper.includes('.') || upper.startsWith('^') || upper.includes('='))) {
    return upper;
  }

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
    if (res.ok) {
      const data = (await res.json()) as { results?: SearchResultItem[] };
      const filtered = (data.results ?? []).filter((r) => {
        if (mode === 'mf') return r.assetType === 'mutualfund';
        if (mode === 'stock') return r.assetType !== 'mutualfund';
        return true;
      });

      const exact = filtered.find(
        (r) => r.symbol === upper || r.symbol === `${upper}.NS` || r.symbol === `MF-${upper}`
      );
      if (exact) return exact.symbol;
      if ((mode === 'mf' || trimmed.includes(' ')) && filtered[0]?.symbol) {
        return filtered[0].symbol;
      }
    }
  } catch {
    // Fallback below
  }

  if (mode === 'mf' && /^\d{5,7}$/.test(upper)) return `MF-${upper}`;
  return upper;
}
