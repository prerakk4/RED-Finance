import { NextRequest, NextResponse } from 'next/server';
import { searchSymbols } from '@/lib/market-data';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') ?? '';
  const results = await searchSymbols(q);
  return NextResponse.json({ results });
}
