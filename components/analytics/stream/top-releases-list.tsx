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
                className={`${GRID} group items-center border-b border-border px-2 py-2.5 text-start text-sm hover:bg-zinc-900/60`}
                style={{ opacity: selected && selected !== release.releaseId ? 0.45 : 1 }}
              >
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{release.title}</b>
                  <span className="block truncate text-xs text-zinc-500">
                    {release.artist} · {plural(release.trackCount, 'track')}
                  </span>
                </span>
                {/* One tooltip per row, shown while the row is hovered or focused. Native
                    title tooltips on the thin store segments were hard to trigger. */}
                <span className="relative hidden sm:block">
                  <span
                    className="flex h-2.5 overflow-hidden rounded-[5px] bg-zinc-900"
                    style={{ width: `${Math.max(2, (release.streams / max) * 100)}%` }}
                  >
                    {parts.map((part) => (
                      <i
                        key={part.key}
                        className="block h-full"
                        style={{ width: `${(part.value / release.streams) * 100}%`, background: part.color }}
                      />
                    ))}
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-0 z-20 mb-2 hidden min-w-[13rem] rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-xs shadow-xl shadow-black/40 group-hover:block group-focus-visible:block"
                  >
                    <b className="mb-1.5 block truncate text-[13px] font-semibold text-zinc-50">{release.title}</b>
                    {parts.map((part) => (
                      <span key={part.key} className="flex items-center gap-2 py-0.5 text-zinc-300">
                        <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: part.color }} />
                        <span className="flex-1">{part.label}</span>
                        <span className="tabular-nums">{formatNumber(part.value)}</span>
                        <span className="w-11 text-end tabular-nums text-zinc-500">
                          {((part.value / release.streams) * 100).toFixed(1)}%
                        </span>
                      </span>
                    ))}
                    <span className="mt-1.5 flex justify-between border-t border-zinc-700 pt-1.5 font-semibold text-zinc-50">
                      <span>Total</span>
                      <span className="tabular-nums">{formatNumber(release.streams)}</span>
                    </span>
                  </span>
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
