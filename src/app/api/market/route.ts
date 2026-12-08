import { NextRequest, NextResponse } from 'next/server';
import { getMarketOverview, getQuote } from '@/lib/market-data';
import type { QuoteSummary } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get('symbols');

  if (symbolsParam) {
    const symbols = symbolsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 60);
    const results = await Promise.all(symbols.map((sym) => getQuote(sym, false)));
    const quotes = results.filter((q): q is QuoteSummary => q !== null);
    return NextResponse.json({ quotes, updatedAt: new Date().toISOString() });
  }

  const overview = await getMarketOverview();
  return NextResponse.json(overview);
}
