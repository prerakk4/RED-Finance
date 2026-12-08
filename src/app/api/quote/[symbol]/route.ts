import { NextRequest, NextResponse } from 'next/server';
import { getStockDetail } from '@/lib/market-data';
import type { Timeframe } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_TIMEFRAMES = new Set<Timeframe>(['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX']);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;
  const decodedSymbol = decodeURIComponent(symbol);
  const { searchParams } = new URL(request.url);
  const rawTf = (searchParams.get('timeframe') ?? '1D').toUpperCase() as Timeframe;
  const timeframe: Timeframe = VALID_TIMEFRAMES.has(rawTf) ? rawTf : '1D';

  const detail = await getStockDetail(decodedSymbol, timeframe);
  if (!detail) {
    return NextResponse.json(
      { error: `Live quote unavailable for ${decodedSymbol}` },
      { status: 404 }
    );
  }
  return NextResponse.json(detail);
}
