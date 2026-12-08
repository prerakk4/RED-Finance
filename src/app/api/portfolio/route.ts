import { NextRequest, NextResponse } from 'next/server';
import {
  deleteHoldingFromSupabase,
  loadPortfolioFromSupabase,
  saveHoldingToSupabase,
} from '@/lib/supabase';
import type { PortfolioHolding } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await loadPortfolioFromSupabase();
  return NextResponse.json(result);
}

export async function PUT(request: NextRequest) {
  const body = (await request.json()) as { holding?: PortfolioHolding };
  if (
    !body.holding?.id ||
    !body.holding?.symbol ||
    !Number.isInteger(Number(body.holding.shares)) ||
    Number(body.holding.shares) <= 0
  ) {
    return NextResponse.json(
      { error: 'Invalid holding payload (shares must be a positive integer)' },
      { status: 400 }
    );
  }
  const ok = await saveHoldingToSupabase(body.holding);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  const ok = await deleteHoldingFromSupabase(id);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}
