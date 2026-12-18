'use client';

import { EmptyNote, Section, Skeleton, ghostButton } from '@/components/analytics/stream/ui';
import { cn } from '@/lib/class-names';
import type { RoyaltyStatementList } from '@/lib/api/royalties-admin';
import { formatInr, formatPeriod, percentOf } from '@/lib/royalties/format';
import { StatusBadge } from './royalty-ui';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function StatementsTable({
  data,
  loading,
  busy,
  selectedId,
  onSelect,
  onPage,
}: {
  data?: RoyaltyStatementList;
  loading: boolean;
  busy: boolean;
  selectedId: string;
  onSelect: (id: string) => void;
  onPage: (page: number) => void;
}) {
  return (
    <Section title="Statements" note="Every uploaded file, newest first. Select one to check, publish or revert it." busy={busy}>
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : !data?.items.length ? (
        <EmptyNote>No statements yet. Upload the first royalty CSV above.</EmptyNote>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="text-xs text-zinc-500">
                  {['File', 'Royalty months', 'Status', 'Lines', 'Matched', 'Total royalty', 'Artists’ share', 'Uploaded'].map(
                    (h, i) => (
                      <th
                        key={h}
                        scope="col"
                        className={cn(
                          'whitespace-nowrap border-b border-border bg-zinc-900/50 px-3 py-2 font-bold',
                          i >= 3 && i <= 6 ? 'text-right' : 'text-left',
                        )}
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => {
                  const selected = s.id === selectedId;
                  return (
                    <tr
                      key={s.id}
                      className={cn('cursor-pointer hover:bg-zinc-900/50', selected && 'bg-violet-500/10')}
                      onClick={() => onSelect(s.id)}
                    >
                      <td className="max-w-[20em] truncate border-b border-border px-3 py-2.5">
                        <button
                          type="button"
                          className="truncate text-left font-semibold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
                          aria-current={selected || undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(s.id);
                          }}
                          title={s.fileName}
                        >
                          {s.fileName}
                        </button>
                      </td>
                      <td className="whitespace-nowrap border-b border-border px-3 py-2.5">
                        {formatPeriod(s.periodFrom, s.periodTo)}
                      </td>
                      <td className="border-b border-border px-3 py-2.5">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="border-b border-border px-3 py-2.5 text-right tabular-nums">
                        {s.lineCount.toLocaleString('en-IN')}
                      </td>
                      <td
                        className={cn(
                          'border-b border-border px-3 py-2.5 text-right tabular-nums',
                          s.unmatchedLines > 0 && 'text-amber-300',
                        )}
                      >
                        {percentOf(s.matchedLines, s.lineCount)}
                      </td>
                      <td className="border-b border-border px-3 py-2.5 text-right font-bold tabular-nums">
                        {formatInr(s.amount)}
                      </td>
                      <td className="border-b border-border px-3 py-2.5 text-right tabular-nums">
                        {formatInr(s.userAmount)}
                      </td>
                      <td className="whitespace-nowrap border-b border-border px-3 py-2.5 text-zinc-400">
                        {s.createdAt ? dateFormat.format(new Date(s.createdAt)) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-end gap-2 text-sm text-zinc-500">
              <span>
                Page {data.page} of {data.totalPages}
              </span>
              <button type="button" className={ghostButton} disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
                Previous
              </button>
              <button
                type="button"
                className={ghostButton}
                disabled={data.page >= data.totalPages}
                onClick={() => onPage(data.page + 1)}
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}
    </Section>
  );
}
