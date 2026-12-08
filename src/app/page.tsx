import { getMarketOverview, getStockDetail } from '@/lib/market-data';
import { DashboardClient } from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [overview, spotlight] = await Promise.all([
    getMarketOverview(true),
    getStockDetail('^NSEI', '1D', true),
  ]);

  return <DashboardClient initialOverview={overview} initialSpotlight={spotlight} />;
}
