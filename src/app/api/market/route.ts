import { NextRequest, NextResponse } from 'next/server';
import { getMarketOverview, getQuote } from '@/lib/market-data';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('mode') ?? 'auto';
  const symbolsParam = searchParams.get('symbols');
  const preferLive = mode !== 'simulated';

  if (symbolsParam) {
    const symbols = symbolsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 60);
    const quotes = await Promise.all(symbols.map((sym) => getQuote(sym, preferLive)));
    return NextResponse.json({ quotes, updatedAt: new Date().toISOString() });
  }

  const overview = await getMarketOverview(preferLive);
  return NextResponse.json(overview);
}
