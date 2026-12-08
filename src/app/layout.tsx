import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { FinanceProvider } from '@/components/FinanceContext';
import { TopNavbar } from '@/components/TopNavbar';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'RED Finance — Live Indian & Global Stocks, Indices & Portfolio Tracker',
  description:
    'RED Finance stock market tracker with interactive charts, NSE/BSE & global indices, named watchlists, portfolio tracking, and live market data.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen transition-colors duration-150">
        <FinanceProvider>
          <TopNavbar />
          <main className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6 lg:px-8">{children}</main>
        </FinanceProvider>
      </body>
    </html>
  );
}
