'use client';

import { Download } from 'lucide-react';
import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import type { ChartOptions, ScriptableContext } from 'chart.js';
import type { ShareItem, StreamTrend } from '@/lib/api/stream-analytics';
import { colorFor } from '@/lib/stream-analytics/colors';
import {
  bucketLabel,
  formatDate,
  formatNumber,
  plural,
  trendCsv,
  type TrendBucket,
  type TrendSplit,
} from '@/lib/stream-analytics/state';
import { cn } from '@/lib/class-names';
import {
  CHART_FONT,
  downloadBlob,
  EmptyNote,
  GRID_COLOR,
  LEGEND_LABELS,
  Section,
  Segmented,
  Skeleton,
  TICK_COLOR,
  TOOLTIP,
} from './ui';

const violetGradient = (ctx: ScriptableContext<'bar'>) => {
  const area = ctx.chart.chartArea;
  if (!area) return '#8b5cf6';
  const gradient = ctx.chart.ctx.createLinearGradient(0, area.bottom, 0, area.top);
  gradient.addColorStop(0, '#5b21b6');
  gradient.addColorStop(1, '#a78bfa');
  return gradient;
};

export function TrendChart({
  trend,
  stores,
  selectedDsp,
  bucket,
  split,
  busy,
  onDsp,
  onBucket,
  onSplit,
}: {
  trend?: StreamTrend;
  stores: ShareItem[];
  selectedDsp: string;
  bucket: TrendBucket;
  split: TrendSplit;
  busy: boolean;
  onDsp: (dsp: string) => void;
  onBucket: (bucket: TrendBucket) => void;
  onSplit: (split: TrendSplit) => void;
}) {
  const data = useMemo(() => {
    if (!trend) return null;
    const single = trend.split === 'none';
    return {
      labels: trend.buckets.map((b) => bucketLabel(b, trend.bucket)),
      datasets: trend.datasets.map((dataset, index) => ({
        label: single ? (stores.find((s) => s.key === selectedDsp)?.label ?? 'Streams') : dataset.label,
        data: dataset.data,
        backgroundColor: single
          ? selectedDsp
            ? colorFor('dsp', selectedDsp, 0)
            : violetGradient
          : colorFor(trend.split === 'dsp' ? 'dsp' : 'other', dataset.key, index),
        borderRadius: single ? 6 : 3,
        maxBarThickness: 64,
      })),
    };
  }, [trend, stores, selectedDsp]);

  const options = useMemo<ChartOptions<'bar'>>(
    () => ({
      maintainAspectRatio: false,
      animation: { duration: 350 },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: { color: TICK_COLOR, font: CHART_FONT },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: GRID_COLOR },
          border: { display: false },
          ticks: { color: TICK_COLOR, font: CHART_FONT, callback: (v) => formatNumber(Number(v)) },
          title: { display: true, text: 'Streams', color: TICK_COLOR, font: { ...CHART_FONT, size: 11 } },
        },
      },
      plugins: {
        legend: { display: split !== 'none', position: 'bottom', labels: { ...LEGEND_LABELS, padding: 16 } },
        tooltip: {
          ...TOOLTIP,
          filter: (item) => (item.parsed.y ?? 0) > 0,
          callbacks: {
            label: (item) => ` ${item.dataset.label}: ${formatNumber(item.parsed.y ?? 0)}`,
            footer: (items) =>
              items.length > 1 ? `Total: ${formatNumber(items.reduce((s, i) => s + (i.parsed.y ?? 0), 0))}` : '',
          },
        },
      },
    }),
    [split],
  );

  const exportCsv = () => {
    if (!trend) return;
    const csv = trendCsv(trend.buckets, data?.datasets ?? []);
    const name = trend.range ? `streams-trend-${trend.range.from}_to_${trend.range.to}.csv` : 'streams-trend.csv';
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), name);
  };

  const note = trend?.range
    ? `${formatDate(trend.range.from)} to ${formatDate(trend.range.to)}` +
      (trend.missingDays ? ` · ${plural(trend.missingDays, 'day')} not reported yet` : '')
    : '';

  return (
    <Section
      className="mb-4"
      title="Streaming Trends"
      note={note}
      busy={busy}
      actions={
        <button
          type="button"
          onClick={exportCsv}
          disabled={!trend}
          title="Export trend as CSV"
          aria-label="Export trend as CSV"
          className="grid h-10 w-10 place-content-center rounded-lg bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
        >
          <Download className="h-[18px] w-[18px]" aria-hidden />
        </button>
      }
    >
      <div className="mb-3.5 flex flex-wrap gap-2" role="group" aria-label="Store">
        <StorePill active={!selectedDsp} onClick={() => onDsp('')}>
          Total
        </StorePill>
        {stores.map((store, index) => (
          <StorePill
            key={store.key}
            active={selectedDsp === store.key}
            onClick={() => onDsp(selectedDsp === store.key ? '' : store.key)}
          >
            <i className="h-2 w-2 rounded-full" style={{ background: colorFor('dsp', store.key, index) }} aria-hidden />
            {store.label}
          </StorePill>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap justify-between gap-2.5">
        <Segmented
          label="Interval"
          value={bucket}
          onChange={onBucket}
          options={[
            { value: 'day', label: 'Daily' },
            { value: 'week', label: 'Weekly' },
            { value: 'month', label: 'Monthly' },
          ]}
        />
        <Segmented
          label="Breakdown"
          value={split}
          onChange={onSplit}
          options={[
            { value: 'none', label: 'Total' },
            { value: 'dsp', label: 'By store' },
            { value: 'release', label: 'By release' },
          ]}
        />
      </div>
      <div className="relative h-[260px] sm:h-[320px]">
        {!data ? (
          <Skeleton className="h-full w-full" />
        ) : trend && trend.total === 0 ? (
          <div className="grid h-full place-content-center">
            <EmptyNote>No streams in this period for these filters.</EmptyNote>
          </div>
        ) : (
          <Bar data={data} options={options} aria-label="Streams over time" role="img" />
        )}
      </div>
    </Section>
  );
}

function StorePill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex min-h-10 items-center gap-2 rounded-xl border border-border bg-zinc-900 px-3.5 text-sm font-semibold text-zinc-200 hover:border-zinc-700',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500',
        active && 'border-primary bg-primary text-white hover:border-primary',
      )}
    >
      {children}
    </button>
  );
}
