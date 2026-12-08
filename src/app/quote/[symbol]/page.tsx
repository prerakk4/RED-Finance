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
  const detail = await getStockDetail(decoded, '1D', true);

  return <StockDetailClient initialDetail={detail} />;
}
