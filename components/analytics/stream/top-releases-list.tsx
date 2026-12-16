'use client';

import type { ShareItem, StreamOverview } from '@/lib/api/stream-analytics';
import { colorFor } from '@/lib/stream-analytics/colors';
import { formatNumber, plural } from '@/lib/stream-analytics/state';
import { EmptyNote, Section, Skeleton } from './ui';

const GRID =
  'grid grid-cols-[minmax(0,1fr)_6em] gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_7em_4em]';

/** Streams per release with a stacked store bar. Ignores the release filter so the choice can be toggled. */
export function TopReleasesList({
  releases,
  stores,
  selected,
  busy,
  onToggle,
}: {
  releases?: StreamOverview['topReleases'];
  stores: ShareItem[];
  selected: string;
  busy: boolean;
  onToggle: (releaseId: string) => void;
}) {
  const max = releases?.items[0]?.streams || 1;

  return (
    <Section
      className="mb-4"
      title="Top Releases"
      note="Streams per release and where they came from. Click a release to filter."
      busy={busy}
    >
      {!releases ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : releases.items.length ? (
        <div className="grid gap-1">
          <div className={`${GRID} px-2 pb-1.5 text-xs font-bold text-zinc-500`}>
            <span>Release</span>
            <span className="hidden sm:block">Stores</span>
            <span className="text-end">Streams</span>
            <span className="hidden text-end sm:block">Share</span>
          </div>
          {releases.items.map((release) => {
            const parts = stores
              .map((store, index) => ({
                ...store,
                value: release.byStore[store.key] ?? 0,
                color: colorFor('dsp', store.key, index),
              }))
              .filter((part) => part.value > 0);
            return (
              <button
                key={release.releaseId}
                type="button"
                aria-pressed={selected === release.releaseId}
                onClick={() => onToggle(release.releaseId)}
                className={`${GRID} items-center border-b border-border px-2 py-2.5 text-start text-sm hover:bg-zinc-900/60`}
                style={{ opacity: selected && selected !== release.releaseId ? 0.45 : 1 }}
              >
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{release.title}</b>
                  <span className="block truncate text-xs text-zinc-500">
                    {release.artist} · {plural(release.trackCount, 'track')}
                  </span>
                </span>
                <span
                  className="hidden h-2.5 overflow-hidden rounded-[5px] bg-zinc-900 sm:flex"
                  style={{ width: `${Math.max(2, (release.streams / max) * 100)}%` }}
                >
                  {parts.map((part) => (
                    <i
                      key={part.key}
                      title={`${part.label}: ${formatNumber(part.value)}`}
                      className="block h-full"
                      style={{ width: `${(part.value / release.streams) * 100}%`, background: part.color }}
                    />
                  ))}
                </span>
                <span className="text-end font-bold tabular-nums">{formatNumber(release.streams)}</span>
                <span className="hidden text-end text-[13px] text-muted-foreground sm:block">
                  {release.share.toFixed(1)}%
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <EmptyNote>No streams in this period for these filters.</EmptyNote>
      )}
    </Section>
  );
}
