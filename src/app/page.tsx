import Link from 'next/link';
import { getMarketOverview, getStockDetail } from '@/lib/market-data';
import { DashboardClient } from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [overview, spotlight] = await Promise.all([
    getMarketOverview(),
    getStockDetail('^NSEI', '1D'),
  ]);

  if (!spotlight) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">
          Live market feed temporarily unavailable
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Unable to reach upstream live market APIs right now. Please refresh in a moment.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-full bg-[#d93025] px-4 py-2 text-xs font-semibold text-white"
        >
          Retry
        </Link>
      </div>
    );
  }

  return <DashboardClient initialOverview={overview} initialSpotlight={spotlight} />;
}
