import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatPercent } from '@/lib/format';

interface PriceBadgeProps {
  changePercent: number;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export function PriceBadge({ changePercent, size = 'sm', showIcon = true }: PriceBadgeProps) {
  const isGain = changePercent >= 0;
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full font-medium tabular-nums ${padding} ${
        isGain
          ? 'bg-[var(--gain-bg)] text-[var(--gain-text)]'
          : 'bg-[var(--loss-bg)] text-[var(--loss-text)]'
      }`}
    >
      {showIcon &&
        (isGain ? (
          <ArrowUpRight className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        ) : (
          <ArrowDownRight className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        ))}
      {formatPercent(changePercent)}
    </span>
  );
}
