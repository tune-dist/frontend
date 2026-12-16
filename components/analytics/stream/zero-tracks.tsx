'use client';

import type { StreamOverview } from '@/lib/api/stream-analytics';
import { formatNumber } from '@/lib/stream-analytics/state';
import { Section, Skeleton } from './ui';

/** Catalog tracks with no streams in the selected period and filters. */
export function ZeroTracks({ zero, busy }: { zero?: StreamOverview['zeroTracks']; busy: boolean }) {
  const hidden = zero ? zero.total - zero.items.length : 0;

  return (
    <Section
      title={zero ? `Tracks with no streams (${formatNumber(zero.total)})` : 'Tracks with no streams'}
      note="These tracks got no streams in the selected period and filters"
      busy={busy}
    >
      {!zero ? (
        <Skeleton className="h-10" />
      ) : zero.total ? (
        <div className="flex flex-wrap gap-1.5">
          {zero.items.map((track) => (
            <span
              key={track.isrc}
              title={`${track.releaseTitle} · ${track.isrc}`}
              className="max-w-full truncate rounded-full border border-border bg-zinc-900 px-2.5 py-1 text-[12.5px] text-zinc-300"
            >
              {track.title}
            </span>
          ))}
          {hidden > 0 ? (
            <span className="px-2.5 py-1 text-[12.5px] text-zinc-500">and {formatNumber(hidden)} more</span>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] text-zinc-500">Every track got streams in this period.</p>
      )}
    </Section>
  );
}
