'use client';

import { useMemo } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import type { ChartOptions, ScriptableContext } from 'chart.js';
import type {
  FinanceBreakdown,
  FinanceTopTrack,
  FinanceTrend,
  FinanceTrendSplit,
  KeyLabel,
} from '@/lib/api/finance';
import { colorFor, OTHERS_KEY, withAlpha } from '@/lib/stream-analytics/colors';
import { formatInr, formatInrShort, formatInrTick, formatMonth } from '@/lib/royalties/format';
import {
  CHART_FONT,
  EmptyNote,
  GRID_COLOR,
  LEGEND_LABELS,
  pointerOnHover,
  Section,
  Segmented,
  Skeleton,
  TICK_COLOR,
  TOOLTIP,
} from '@/components/analytics/stream/ui';

const violetGradient = (ctx: ScriptableContext<'bar'>) => {
  const area = ctx.chart.chartArea;
  if (!area) return '#8b5cf6';
  const gradient = ctx.chart.ctx.createLinearGradient(0, area.bottom, 0, area.top);
  gradient.addColorStop(0, '#5b21b6');
  gradient.addColorStop(1, '#a78bfa');
  return gradient;
};

// ── trend ──────────────────────────────────────────────────────────────────

export function EarningsTrend({
  trend,
  split,
  busy,
  onSplit,
}: {
  trend?: FinanceTrend;
  split: FinanceTrendSplit;
  busy: boolean;
  onSplit: (split: FinanceTrendSplit) => void;
}) {
  const data = useMemo(() => {
    if (!trend) return null;
    const single = trend.split === 'none';
    return {
      labels: trend.months.map(formatMonth),
      datasets: trend.datasets.map((dataset, index) => ({
        label: dataset.label,
        data: dataset.data,
        backgroundColor: single
          ? violetGradient
          : colorFor(trend.split === 'store' ? 'dsp' : 'other', dataset.key, index),
        borderRadius: single ? 6 : 3,
        maxBarThickness: 72,
      })),
    };
  }, [trend]);

  const empty = !!trend && trend.datasets.every((d) => d.data.every((v) => v === 0));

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
          ticks: { color: TICK_COLOR, font: CHART_FONT, callback: (v) => formatInrTick(Number(v)) },
          title: { display: true, text: 'Earnings (₹)', color: TICK_COLOR, font: { ...CHART_FONT, size: 11 } },
        },
      },
      plugins: {
        legend: { display: split !== 'none', position: 'bottom', labels: { ...LEGEND_LABELS, padding: 16 } },
        tooltip: {
          ...TOOLTIP,
          filter: (item) => (item.parsed.y ?? 0) > 0,
          callbacks: {
            label: (item) => ` ${item.dataset.label}: ${formatInr(item.parsed.y ?? 0)}`,
            footer: (items) =>
              items.length > 1 ? `Total: ${formatInr(items.reduce((s, i) => s + (i.parsed.y ?? 0), 0))}` : '',
          },
        },
      },
    }),
    [split],
  );

  const note = trend?.range ? `Royalty months ${formatMonth(trend.range.from)} to ${formatMonth(trend.range.to)}` : '';

  return (
    <Section className="mb-4" title="Earnings Trend" note={note} busy={busy}>
      <Segmented
        className="mb-3"
        label="Breakdown"
        value={split}
        onChange={onSplit}
        options={[
          { value: 'none', label: 'Total' },
          { value: 'store', label: 'By store' },
          { value: 'release', label: 'By release' },
          { value: 'label', label: 'By label' },
        ]}
      />
      <div className="relative h-[260px] sm:h-[320px]">
        {!data ? (
          <Skeleton className="h-full w-full" />
        ) : empty ? (
          <div className="grid h-full place-content-center">
            <EmptyNote>No earnings in this period for these filters.</EmptyNote>
          </div>
        ) : (
          <Bar data={data} options={options} aria-label="Earnings by royalty month" role="img" />
        )}
      </div>
    </Section>
  );
}

// ── donuts ─────────────────────────────────────────────────────────────────

/**
 * Donut + legend for one dimension. The breakdown ignores its own filter, so
 * every slice stays visible; clicking a slice or legend row toggles it.
 */
export function EarningsDonut({
  title,
  note,
  kind,
  breakdown,
  selected,
  busy,
  onToggle,
}: {
  title: string;
  note?: string;
  kind: 'dsp' | 'other';
  breakdown?: FinanceBreakdown;
  selected: string;
  busy: boolean;
  onToggle: (key: string) => void;
}) {
  const entries = useMemo(() => {
    if (!breakdown) return [];
    const items = breakdown.items.map((i) => ({ key: i.key, label: i.label, amount: i.amount }));
    return breakdown.others > 0 ? [...items, { key: OTHERS_KEY, label: 'Others', amount: breakdown.others }] : items;
  }, [breakdown]);

  const total = breakdown?.total ?? 0;
  const colors = entries.map((e, i) => colorFor(kind, e.key, i));
  const dim = (key: string) => !!selected && selected !== key;
  const pct = (amount: number) => (total > 0 ? (amount / total) * 100 : 0);

  const options = useMemo<ChartOptions<'doughnut'>>(
    () => ({
      cutout: '72%',
      maintainAspectRatio: false,
      animation: { duration: 350 },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...TOOLTIP,
          callbacks: {
            label: (c) => ` ${formatInr(c.parsed)} · ${(total > 0 ? (c.parsed / total) * 100 : 0).toFixed(1)}%`,
          },
        },
      },
      onHover: pointerOnHover,
      onClick: (_event, elements) => {
        const entry = elements.length ? entries[elements[0].index] : undefined;
        if (entry && entry.key !== OTHERS_KEY) onToggle(entry.key);
      },
    }),
    [entries, total, onToggle],
  );

  return (
    <Section title={title} note={note} busy={busy}>
      <div className="relative my-1.5 mb-3.5 h-[210px]">
        {!breakdown ? (
          <Skeleton className="mx-auto h-full w-[210px] rounded-full" />
        ) : entries.length ? (
          <>
            <Doughnut
              aria-label={`${title} chart`}
              role="img"
              options={options}
              data={{
                labels: entries.map((e) => e.label),
                datasets: [
                  {
                    data: entries.map((e) => e.amount),
                    backgroundColor: colors.map((c, i) => (dim(entries[i].key) ? withAlpha(c, '40') : c)),
                    borderColor: '#0e0e11',
                    borderWidth: 3,
                    hoverOffset: 6,
                  },
                ],
              }}
            />
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <b className="text-[24px] font-extrabold leading-none tabular-nums">{formatInrShort(total)}</b>
              <span className="mt-1 text-[10.5px] font-bold tracking-[.06em] text-zinc-500">
                {selected ? 'FILTERED' : 'EARNINGS'}
              </span>
            </div>
          </>
        ) : (
          <div className="grid h-full place-content-center">
            <EmptyNote>No earnings</EmptyNote>
          </div>
        )}
      </div>
      <div className="grid gap-0.5 text-[13px]">
        {entries.map((entry, index) => (
          <button
            key={entry.key}
            type="button"
            disabled={entry.key === OTHERS_KEY}
            aria-pressed={selected === entry.key}
            onClick={() => onToggle(entry.key)}
            className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md px-1.5 py-[5px] text-start text-zinc-200 hover:bg-zinc-900 disabled:cursor-default disabled:hover:bg-transparent"
            style={{ opacity: dim(entry.key) ? 0.4 : 1 }}
          >
            <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: colors[index] }} aria-hidden />
            <span className="truncate" title={entry.label}>
              {entry.label}
            </span>
            <em className="not-italic tabular-nums text-muted-foreground">
              {formatInr(entry.amount)} · {Math.round(pct(entry.amount))}%
            </em>
          </button>
        ))}
      </div>
    </Section>
  );
}

// ── top tracks ─────────────────────────────────────────────────────────────

const shorten = (text: string) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);

/** 10 highest earning tracks, stacked by store. Clicking a track searches for it in the table. */
export function TopEarningTracks({
  tracks,
  stores,
  busy,
  onPick,
}: {
  tracks?: FinanceTopTrack[];
  stores: KeyLabel[];
  busy: boolean;
  onPick: (isrc: string) => void;
}) {
  const data = useMemo(() => {
    if (!tracks) return null;
    const used = stores
      .map((store, index) => ({ ...store, color: colorFor('dsp', store.key, index) }))
      .filter((store) => tracks.some((t) => t.byStore[store.key]));
    return {
      labels: tracks.map((t) => shorten(t.title)),
      datasets: used.map((store) => ({
        label: store.label,
        data: tracks.map((t) => t.byStore[store.key] ?? 0),
        backgroundColor: store.color,
        borderRadius: 4,
        borderSkipped: false as const,
        barThickness: 16,
      })),
    };
  }, [tracks, stores]);

  const options = useMemo<ChartOptions<'bar'>>(
    () => ({
      indexAxis: 'y',
      maintainAspectRatio: false,
      animation: { duration: 350 },
      // Bars run sideways: pick the track by the row under the cursor.
      interaction: { mode: 'index', axis: 'y', intersect: false },
      scales: {
        x: {
          stacked: true,
          grid: { color: GRID_COLOR },
          border: { display: false },
          ticks: { color: TICK_COLOR, font: CHART_FONT, callback: (v) => formatInrTick(Number(v)) },
        },
        y: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: { color: '#e4e4e7', font: { ...CHART_FONT, size: 12.5 } },
        },
      },
      plugins: {
        legend: { position: 'bottom', labels: LEGEND_LABELS },
        tooltip: {
          ...TOOLTIP,
          filter: (item) => (item.parsed.x ?? 0) > 0,
          callbacks: {
            title: (items) => {
              const track = tracks?.[items[0]?.dataIndex ?? -1];
              return track ? [track.title, track.release] : '';
            },
            label: (item) => ` ${item.dataset.label}: ${formatInr(item.parsed.x ?? 0)}`,
            footer: (items) => `Total: ${formatInr(items.reduce((s, i) => s + (i.parsed.x ?? 0), 0))}`,
          },
        },
      },
      onHover: pointerOnHover,
      onClick: (_event, elements) => {
        const track = elements.length ? tracks?.[elements[0].index] : undefined;
        if (track) onPick(track.isrc);
      },
    }),
    [tracks, onPick],
  );

  return (
    <Section
      title="Top Earning Tracks"
      note="The 10 highest earning tracks, split by store. Click a track to find it in the table."
      busy={busy}
    >
      <div className="relative h-[400px]">
        {!data ? (
          <Skeleton className="h-full w-full" />
        ) : tracks?.length ? (
          <Bar data={data} options={options} aria-label="Top earning tracks by store" role="img" />
        ) : (
          <div className="grid h-full place-content-center">
            <EmptyNote>No earnings in this period for these filters.</EmptyNote>
          </div>
        )}
      </div>
    </Section>
  );
}
