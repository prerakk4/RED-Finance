import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getStockDetail } from '@/lib/market-data';
import { StockDetailClient } from '@/components/StockDetailClient';

export const dynamic = 'force-dynamic';

export default async function StockQuotePage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const decoded = decodeURIComponent(symbol);
  const detail = await getStockDetail(decoded, '1D');

  if (!detail) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          Live quote not found for &ldquo;{decoded}&rdquo;
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          No live exchange data was returned for this symbol. For Indian stocks, include the NSE/BSE suffix (for example, <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">RELIANCE.NS</code> or <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">TCS.NS</code>).
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1557b0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Markets
        </Link>
      </div>
    );
  }

  return <StockDetailClient initialDetail={detail} />;
}
