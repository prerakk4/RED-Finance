'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Briefcase,
  Moon,
  PieChart,
  Radio,
  RefreshCw,
  Search,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFinance } from './FinanceContext';
import type { SearchResultItem } from '@/lib/types';
import { formatPercent, formatPrice } from '@/lib/format';

export function TopNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { autoRefresh, setAutoRefresh, darkMode, toggleDarkMode } = useFinance();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { results: SearchResultItem[] };
        if (active) {
          setResults(data.results ?? []);
          setActiveIndex(0);
        }
      } catch {
        // Ignore transient search errors
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const navigateToSymbol = (symbol: string) => {
    setOpen(false);
    setQuery('');
    router.push(`/quote/${encodeURIComponent(symbol)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) navigateToSymbol(target.symbol);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Brand & Nav Links */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d93025] text-white shadow-sm">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold tracking-tight text-[#d93025] dark:text-[#f28b82]">
                RED
              </span>
              <span className="text-lg font-medium text-[var(--text-primary)]">Finance</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                pathname === '/'
                  ? 'bg-[#e8f0fe] text-[#1a73e8] dark:bg-[#1a73e8]/20 dark:text-[#8ab4f8]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Activity className="h-4 w-4" />
              Markets
            </Link>
            <Link
              href="/#stock-portfolio"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Briefcase className="h-4 w-4" />
              Stock Portfolio
            </Link>
            <Link
              href="/#mf-portfolio"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PieChart className="h-4 w-4" />
              MF Portfolio
            </Link>
          </nav>
        </div>

        {/* Center: Google-style Search Bar */}
        <div ref={wrapperRef} className="relative order-3 w-full md:order-2 md:max-w-md lg:max-w-lg flex-1">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-secondary)]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search 3,010+ NSE stocks, ETFs, Mutual Funds & indices (Press /)"
              aria-label="Search stocks and symbols"
              className="w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 pl-10 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/20 transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-3 rounded-full p-0.5 text-[var(--text-secondary)] hover:bg-[var(--border-hairline)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {open && results.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 max-h-96 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1.5 shadow-xl">
              <div className="px-3.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                {query ? 'Matching symbols' : 'Popular symbols'}
              </div>
              {results.map((item, idx) => (
                <button
                  key={item.symbol}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => navigateToSymbol(item.symbol)}
                  className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors ${
                    idx === activeIndex ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex min-w-[72px] items-center justify-center rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)] border border-[var(--border-hairline)]">
                      {item.symbol}
                    </span>
                    <div className="truncate">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.name}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {item.exchange} ·{' '}
                        {item.assetType === 'mutualfund'
                          ? 'MUTUAL FUND'
                          : item.assetType.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  {item.price !== undefined && (
                    <div className="text-right tabular-nums ml-3 shrink-0">
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        {formatPrice(item.price, 'USD', item.assetType === 'index')}
                      </div>
                      {item.changePercent !== undefined && (
                        <div
                          className={`text-xs font-medium ${
                            item.changePercent >= 0
                              ? 'text-[var(--gain-text)]'
                              : 'text-[var(--loss-text)]'
                          }`}
                        >
                          {formatPercent(item.changePercent)}
                        </div>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Economic Times Link, Live Indicator, Auto Refresh, Theme */}
        <div className="order-2 md:order-3 flex items-center gap-2">
          <a
            href="https://economictimes.indiatimes.com/default_prime.cms"
            target="_blank"
            rel="noopener noreferrer"
            title="The Economic Times"
            aria-label="Open The Economic Times"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[#c4161c]/50 hover:bg-[#fce8e6]/40 dark:hover:bg-[#c4161c]/15 transition-colors"
          >
            <svg
              viewBox="0 0 28 20"
              className="h-4 w-6 shrink-0"
              aria-hidden="true"
            >
              <rect width="28" height="20" rx="4" fill="#c4161c" />
              <text
                x="14"
                y="14.5"
                textAnchor="middle"
                fill="#ffffff"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontWeight="700"
                fontSize="12"
                letterSpacing="-0.5"
              >
                ET
              </text>
            </svg>
            <span className="hidden xl:inline">Economic Times</span>
          </a>

          <span
            title="Live market quotes enabled"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gain-text)]/30 bg-[var(--gain-bg)] px-3 py-1.5 text-xs font-medium text-[var(--gain-text)]"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Live</span>
          </span>

          <button
            type="button"
            onClick={() => setAutoRefresh(!autoRefresh)}
            title={autoRefresh ? 'Auto-refresh every 10s (ON)' : 'Auto-refresh (OFF)'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              autoRefresh
                ? 'border-[var(--accent-blue)]/40 bg-[#e8f0fe]/70 text-[#1a73e8] dark:bg-[#1a73e8]/15 dark:text-[#8ab4f8]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${autoRefresh ? 'animate-spin [animation-duration:8s]' : ''}`} />
            <span className="hidden sm:inline">10s</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle dark mode"
            className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
