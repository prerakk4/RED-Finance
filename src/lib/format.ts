export function getCurrencySymbol(currency: string): string {
  switch (currency.toUpperCase()) {
    case 'INR':
      return '₹';
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'JPY':
      return '¥';
    case 'HKD':
      return 'HK$';
    default:
      return `${currency} `;
  }
}

function getLocaleForCurrency(currency: string): string {
  return currency.toUpperCase() === 'INR' ? 'en-IN' : 'en-US';
}

export function formatPrice(value: number, currency = 'INR', isIndex = false): string {
  if (!Number.isFinite(value)) return '—';
  const decimals = value < 5 ? 4 : 2;
  const locale = getLocaleForCurrency(currency);
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

  if (isIndex) return formatted;
  return `${getCurrencySymbol(currency)}${formatted}`;
}

export function formatSignedChange(value: number, currency = 'INR', isIndex = false): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const decimals = abs < 5 && abs > 0 ? 4 : 2;
  const sign = value >= 0 ? '+' : '-';
  const locale = getLocaleForCurrency(currency);
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  if (isIndex) return `${sign}${formatted}`;
  return `${sign}${getCurrencySymbol(currency)}${formatted}`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatCompactNumber(value: number | null, currency?: string): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const upperCurrency = currency?.toUpperCase();
  const prefix = upperCurrency ? getCurrencySymbol(upperCurrency) : '';
  const abs = Math.abs(value);

  // Use Indian Crore / Lakh Crore notation for INR values
  if (upperCurrency === 'INR') {
    if (abs >= 1e12) return `${prefix}${(value / 1e12).toFixed(2)}L Cr`;
    if (abs >= 1e7) return `${prefix}${Math.round(value / 1e7).toLocaleString('en-IN')} Cr`;
    if (abs >= 1e5) return `${prefix}${(value / 1e5).toFixed(2)} L`;
    return `${prefix}${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }

  if (abs >= 1e12) return `${prefix}${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${prefix}${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${prefix}${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${prefix}${(value / 1e3).toFixed(1)}K`;
  return `${prefix}${value.toFixed(0)}`;
}
