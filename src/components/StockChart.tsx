'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import type { ChartPoint, Timeframe } from '@/lib/types';
import { formatCompactNumber, formatPercent, formatPrice, formatSignedChange } from '@/lib/format';

export const TIMEFRAMES: Timeframe[] = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'MAX'];

interface StockChartProps {
  points: ChartPoint[];
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  previousClose: number;
  currency?: string;
  isIndex?: boolean;
  loading?: boolean;
  height?: number;
}

export function StockChart({
  points,
  timeframe,
  onTimeframeChange,
  previousClose,
  currency = 'USD',
  isIndex = false,
  loading = false,
  height = 290,
}: StockChartProps) {
  const gradientId = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const padTop = 16;
  const padBottom = 38;
  const padLeft = 4;
  const padRight = 58;
  const plotHeight = height - padTop - padBottom;
  const plotWidth = width - padLeft - padRight;

  const baseline = timeframe === '1D' ? previousClose : points[0]?.close ?? previousClose;
  const latestClose = points[points.length - 1]?.close ?? baseline;
  const isGain = latestClose >= baseline;
  const strokeColor = isGain ? 'var(--gain-text)' : 'var(--loss-text)';

  const { minVal, maxVal, linePath, areaPath, baselineY, yTicks, xTicks } = useMemo(() => {
    if (points.length < 2) {
      return {
        minVal: 0,
        maxVal: 1,
        linePath: '',
        areaPath: '',
        baselineY: padTop + plotHeight / 2,
        yTicks: [] as Array<{ y: number; label: string }>,
        xTicks: [] as Array<{ x: number; label: string }>,
      };
    }

    const closes = points.map((p) => p.close);
    const allValues = timeframe === '1D' ? [...closes, baseline] : closes;
    const rawMin = Math.min(...allValues);
    const rawMax = Math.max(...allValues);
    const padRange = Math.max((rawMax - rawMin) * 0.12, rawMax * 0.002);
    const minV = rawMin - padRange;
    const maxV = rawMax + padRange;
    const span = maxV - minV || 1;

    const getX = (i: number) => padLeft + (i / (points.length - 1)) * plotWidth;
    const getY = (v: number) => padTop + ((maxV - v) / span) * plotHeight;

    const coords = points.map((p, i) => ({
      x: getX(i),
      y: getY(p.close),
    }));

    const lPath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ');
    const aPath = `${lPath} L ${coords[coords.length - 1].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(padTop + plotHeight).toFixed(2)} Z`;

    const yTickCount = 4;
    const yT = Array.from({ length: yTickCount }, (_, idx) => {
      const ratio = idx / (yTickCount - 1);
      const val = maxV - ratio * span;
      return {
        y: padTop + ratio * plotHeight,
        label: val >= 1000 ? val.toLocaleString('en-US', { maximumFractionDigits: 0 }) : val.toFixed(2),
      };
    });

    const xCount = 5;
    const xT = Array.from({ length: xCount }, (_, idx) => {
      const pointIndex = Math.round((idx / (xCount - 1)) * (points.length - 1));
      return {
        x: getX(pointIndex),
        label: points[pointIndex]?.label ?? '',
      };
    });

    return {
      minVal: minV,
      maxVal: maxV,
      linePath: lPath,
      areaPath: aPath,
      baselineY: getY(baseline),
      yTicks: yT,
      xTicks: xT,
    };
  }, [points, baseline, timeframe, plotHeight, plotWidth]);

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const activeDelta = activePoint ? activePoint.close - baseline : latestClose - baseline;
  const activePct = baseline ? (activeDelta / baseline) * 100 : 0;

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || points.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padLeft) / plotWidth));
    const idx = Math.round(ratio * (points.length - 1));
    setHoverIdx(idx);
  };

  const hoverCoords = useMemo(() => {
    if (hoverIdx === null || points.length < 2) return null;
    const pt = points[hoverIdx];
    const span = maxVal - minVal || 1;
    return {
      x: padLeft + (hoverIdx / (points.length - 1)) * plotWidth,
      y: padTop + ((maxVal - pt.close) / span) * plotHeight,
    };
  }, [hoverIdx, points, minVal, maxVal, plotHeight, plotWidth]);

  return (
    <div>
      {/* Timeframe selector + Hover Readout */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {TIMEFRAMES.map((tf) => {
            const selected = tf === timeframe;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-[#e8f0fe] text-[#1a73e8] dark:bg-[#1a73e8]/20 dark:text-[#8ab4f8]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          {activePoint ? (
            <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1">
              <span className="font-semibold text-[var(--text-primary)]">
                {formatPrice(activePoint.close, currency, isIndex)}
              </span>
              <span className={activeDelta >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}>
                {formatSignedChange(activeDelta, currency, isIndex)} ({formatPercent(activePct)})
              </span>
              <span className="text-[var(--text-secondary)]">· {activePoint.label}</span>
              {activePoint.volume > 0 && (
                <span className="hidden sm:inline text-[var(--text-secondary)]">
                  · Vol {formatCompactNumber(activePoint.volume)}
                </span>
              )}
            </div>
          ) : (
            <div className="text-[var(--text-secondary)]">
              Period change:{' '}
              <span className={`font-semibold ${isGain ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}`}>
                {formatSignedChange(latestClose - baseline, currency, isIndex)} ({formatPercent(activePct)})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive SVG Chart */}
      <div className={`relative w-full transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none touch-none"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Right Y-Axis Labels */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={t.y}
                x2={padLeft + plotWidth}
                y2={t.y}
                stroke="var(--border-hairline)"
                strokeOpacity="0.55"
                strokeWidth="1"
              />
              <text
                x={padLeft + plotWidth + 8}
                y={t.y + 4}
                fontSize="11"
                fill="var(--text-secondary)"
                className="tabular-nums"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* Previous Close / Baseline Dotted Line */}
          {baselineY >= padTop && baselineY <= padTop + plotHeight && (
            <line
              x1={padLeft}
              y1={baselineY}
              x2={padLeft + plotWidth}
              y2={baselineY}
              stroke="var(--text-secondary)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              strokeOpacity="0.7"
            />
          )}

          {/* Area Fill & Price Line */}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* X-Axis Labels */}
          {xTicks.map((t, i) => (
            <text
              key={i}
              x={t.x}
              y={height - 10}
              fontSize="11"
              fill="var(--text-secondary)"
              textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
            >
              {t.label}
            </text>
          ))}

          {/* Hover Crosshair */}
          {hoverCoords && (
            <g>
              <line
                x1={hoverCoords.x}
                y1={padTop}
                x2={hoverCoords.x}
                y2={padTop + plotHeight}
                stroke="var(--text-secondary)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={hoverCoords.x}
                cy={hoverCoords.y}
                r="5"
                fill={strokeColor}
                stroke="var(--bg-surface)"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
