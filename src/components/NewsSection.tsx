import React from 'react';
import Link from 'next/link';
import { ExternalLink, Newspaper } from 'lucide-react';
import type { NewsItem } from '@/lib/types';

interface NewsSectionProps {
  news: NewsItem[];
  title?: string;
}

export function NewsSection({ news, title = "Today's Financial News" }: NewsSectionProps) {
  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs">
      <div className="mb-4 flex items-center gap-2">
        <Newspaper className="h-5 w-5 text-[#1a73e8]" />
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
      </div>

      <div className="divide-y divide-[var(--border-hairline)]">
        {news.map((item) => (
          <article key={item.id} className="py-3.5 first:pt-1 last:pb-1">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{item.publisher}</span>
              <span>·</span>
              <span>{item.relativeTime}</span>
              {item.sentiment !== 'neutral' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    item.sentiment === 'positive'
                      ? 'bg-[var(--gain-bg)] text-[var(--gain-text)]'
                      : 'bg-[var(--loss-bg)] text-[var(--loss-text)]'
                  }`}
                >
                  {item.sentiment === 'positive' ? 'Bullish' : 'Bearish'}
                </span>
              )}
            </div>

            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-start gap-1.5 text-sm font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
            >
              <span>{item.title}</span>
              <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-0 group-hover:opacity-75 transition-opacity" />
            </a>

            {item.summary && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {item.summary}
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.relatedSymbols.map((sym) => (
                <Link
                  key={sym}
                  href={`/quote/${encodeURIComponent(sym)}`}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)] transition-colors"
                >
                  {sym}
                </Link>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
