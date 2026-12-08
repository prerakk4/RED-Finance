import { NextRequest, NextResponse } from 'next/server';
import {
  deleteMfHoldingFromSupabase,
  loadMfPortfolioFromSupabase,
  saveMfHoldingToSupabase,
} from '@/lib/supabase';
import type { MfHolding } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await loadMfPortfolioFromSupabase();
  return NextResponse.json(result);
}

export async function PUT(request: NextRequest) {
  const body = (await request.json()) as { holding?: MfHolding };
  if (!body.holding?.id || !body.holding?.symbol) {
    return NextResponse.json({ error: 'Invalid mutual fund holding payload' }, { status: 400 });
  }
  const ok = await saveMfHoldingToSupabase(body.holding);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  const ok = await deleteMfHoldingFromSupabase(id);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}
