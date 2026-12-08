import { NextRequest, NextResponse } from 'next/server';
import {
  deleteWatchlistFromSupabase,
  loadWatchlistsFromSupabase,
  saveWatchlistToSupabase,
} from '@/lib/supabase';
import type { NamedWatchlist } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await loadWatchlistsFromSupabase();
  return NextResponse.json(result);
}

export async function PUT(request: NextRequest) {
  const body = (await request.json()) as {
    watchlist?: NamedWatchlist;
    sortOrder?: number;
  };
  if (!body.watchlist?.id || !body.watchlist?.name) {
    return NextResponse.json({ error: 'Invalid watchlist payload' }, { status: 400 });
  }
  const ok = await saveWatchlistToSupabase(body.watchlist, body.sortOrder);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }
  const ok = await deleteWatchlistFromSupabase(id);
  return NextResponse.json({ ok, backend: ok ? 'supabase' : 'uninitialized' });
}
