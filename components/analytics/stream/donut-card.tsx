'use client';

import { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import type { Breakdown } from '@/lib/api/stream-analytics';
import { colorFor, OTHERS_KEY, withAlpha } from '@/lib/stream-analytics/colors';
import { formatNumber } from '@/lib/stream-analytics/state';
import { EmptyNote, pointerOnHover, Section, Skeleton, TOOLTIP } from './ui';

/**
 * Donut + legend for one dimension. The breakdown already ignores its own
 * filter, so every slice stays visible; the selected one stays bright.
 * Clicking a slice or legend row toggles that filter.
 */
export function DonutCard({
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
  breakdown?: Breakdown;
  selected: string;
  busy: boolean;
  onToggle: (key: string) => void;
}) {
  const entries = useMemo(() => {
    if (!breakdown) return [];
    const items = breakdown.items.map((i) => ({ key: i.key, label: i.label, streams: i.streams }));
    const restOfList = breakdown.others;
    if (items.length + (restOfList > 0 ? 1 : 0) <= 6) {
      return restOfList > 0 ? [...items, { key: OTHERS_KEY, label: 'Others', streams: restOfList }] : items;
    }
    const others = items.slice(5).reduce((s, i) => s + i.streams, 0) + restOfList;
    return [...items.slice(0, 5), { key: OTHERS_KEY, label: 'Others', streams: others }];
  }, [breakdown]);

  const total = breakdown?.total ?? 0;
  const colors = entries.map((e, i) => colorFor(kind, e.key, i));
  const dim = (key: string) => !!selected && selected !== key;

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
            label: (c) =>
              ` ${formatNumber(c.parsed)} streams · ${total ? ((c.parsed / total) * 100).toFixed(1) : 0}%`,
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
                    data: entries.map((e) => e.streams),
                    backgroundColor: colors.map((c, i) => (dim(entries[i].key) ? withAlpha(c, '40') : c)),
                    borderColor: '#0e0e11',
                    borderWidth: 3,
                    hoverOffset: 6,
                  },
                ],
              }}
            />
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <b className="text-[26px] font-extrabold leading-none">{formatNumber(total)}</b>
              <span className="mt-1 text-[10.5px] font-bold tracking-[.06em] text-zinc-500">
                {selected ? 'FILTERED' : 'STREAMS'}
              </span>
            </div>
          </>
        ) : (
          <div className="grid h-full place-content-center">
            <EmptyNote>No streams</EmptyNote>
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
            <span className="truncate">{entry.label}</span>
            <em className="not-italic tabular-nums text-muted-foreground">
              {formatNumber(entry.streams)} · {total ? Math.round((entry.streams / total) * 100) : 0}%
            </em>
          </button>
        ))}
      </div>
    </Section>
  );
}
