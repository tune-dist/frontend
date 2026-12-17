'use client';

import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import type { ShareItem, StreamOverview } from '@/lib/api/stream-analytics';
import { colorFor } from '@/lib/stream-analytics/colors';
import { formatNumber } from '@/lib/stream-analytics/state';
import {
  CHART_FONT,
  EmptyNote,
  GRID_COLOR,
  LEGEND_LABELS,
  pointerOnHover,
  Section,
  Skeleton,
  TICK_COLOR,
  TOOLTIP,
} from './ui';

const shorten = (text: string) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);

/** 10 most streamed tracks as a horizontal bar, stacked by store. Click toggles the track filter. */
export function TopTracksChart({
  tracks,
  stores,
  busy,
  onToggle,
}: {
  tracks?: StreamOverview['topTracks'];
  stores: ShareItem[];
  busy: boolean;
  onToggle: (isrc: string) => void;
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
      // Bars run sideways, so pick the track by the row under the cursor (y).
      // Chart.js matches 'index' mode on x by default, which picked whichever
      // track's bar ended nearest the cursor. Shared by hover, tooltip and click.
      interaction: { mode: 'index', axis: 'y', intersect: false },
      scales: {
        x: {
          stacked: true,
          grid: { color: GRID_COLOR },
          border: { display: false },
          ticks: { color: TICK_COLOR, font: CHART_FONT, callback: (v) => formatNumber(Number(v)) },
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
              return track ? [track.title, track.releaseTitle] : '';
            },
            label: (item) => ` ${item.dataset.label}: ${formatNumber(item.parsed.x ?? 0)}`,
            footer: (items) => `Total: ${formatNumber(items.reduce((s, i) => s + (i.parsed.x ?? 0), 0))}`,
          },
        },
      },
      onHover: pointerOnHover,
      onClick: (_event, elements) => {
        const track = elements.length ? tracks?.[elements[0].index] : undefined;
        if (track) onToggle(track.isrc);
      },
    }),
    [tracks, onToggle],
  );

  return (
    <Section title="Top Tracks" note="Your 10 most streamed tracks, split by store. Click a track to filter." busy={busy}>
      <div className="relative h-[400px]">
        {!data ? (
          <Skeleton className="h-full w-full" />
        ) : tracks?.length ? (
          <Bar data={data} options={options} aria-label="Top tracks by store" role="img" />
        ) : (
          <div className="grid h-full place-content-center">
            <EmptyNote>No streams in this period for these filters.</EmptyNote>
          </div>
        )}
      </div>
    </Section>
  );
}
