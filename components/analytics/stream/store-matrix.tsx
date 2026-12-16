'use client';

import type { StreamMatrix } from '@/lib/api/stream-analytics';
import { colorFor } from '@/lib/stream-analytics/colors';
import { formatNumber, type MatrixRows } from '@/lib/stream-analytics/state';
import { EmptyNote, ghostButton, Section, Segmented, Skeleton } from './ui';

/** Track or release × store grid, shaded by each store's share of the row. */
export function StoreMatrix({
  matrix,
  rows,
  busy,
  onRows,
  onMore,
}: {
  matrix?: StreamMatrix;
  rows: MatrixRows;
  busy: boolean;
  onRows: (rows: MatrixRows) => void;
  onMore: () => void;
}) {
  return (
    <Section
      className="mb-4"
      title="Store Performance"
      note={`Streams for each ${rows === 'track' ? 'track' : 'release'} on each store`}
      busy={busy}
      actions={
        <Segmented
          label="Rows"
          value={rows}
          onChange={onRows}
          options={[
            { value: 'track', label: 'Tracks' },
            { value: 'release', label: 'Releases' },
          ]}
        />
      }
    >
      {!matrix ? (
        <Skeleton className="h-64" />
      ) : !matrix.rows.length ? (
        <EmptyNote>No streams in this period for these filters.</EmptyNote>
      ) : (
        <>
          <div className="overflow-x-auto rounded-[10px] border border-border">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr>
                  <th className="whitespace-nowrap border-b border-border bg-zinc-900/50 px-2.5 py-2.5 text-start text-xs font-bold text-zinc-500">
                    {rows === 'track' ? 'Track' : 'Release'}
                  </th>
                  {matrix.stores.map((store, i) => (
                    <th
                      key={store.key}
                      className="whitespace-nowrap border-b border-border bg-zinc-900/50 px-2.5 py-2.5 text-end text-xs font-bold text-zinc-500"
                    >
                      <span
                        className="mr-2 inline-block h-2 w-2 rounded-full align-[1px]"
                        style={{ background: colorFor('dsp', store.key, i) }}
                        aria-hidden
                      />
                      {store.label}
                    </th>
                  ))}
                  <th className="border-b border-border bg-zinc-900/50 px-2.5 py-2.5 text-end text-xs font-bold text-zinc-500">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {matrix.rows.map((row) => (
                  <tr key={row.key} className="group">
                    <td
                      className="max-w-[22em] truncate border-b border-border px-2.5 py-2.5 group-hover:bg-zinc-900/50"
                      title={row.sub ? `${row.label} · ${row.sub}` : row.label}
                    >
                      {row.label}
                    </td>
                    {matrix.stores.map((store, i) => {
                      const value = row.byStore[store.key] ?? 0;
                      const pct = Math.round(6 + Math.min(1, value / Math.max(1, row.total)) * 22);
                      return (
                        <td
                          key={store.key}
                          className={`border-b border-border px-2.5 py-2.5 text-end tabular-nums ${value ? '' : 'group-hover:bg-zinc-900/50'}`}
                          style={
                            value
                              ? { background: `color-mix(in srgb, ${colorFor('dsp', store.key, i)} ${pct}%, transparent)` }
                              : undefined
                          }
                        >
                          {value ? formatNumber(value) : <span className="text-zinc-700">–</span>}
                        </td>
                      );
                    })}
                    <td className="border-b border-border px-2.5 py-2.5 text-end font-bold tabular-nums group-hover:bg-zinc-900/50">
                      {formatNumber(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2 text-[13px] text-zinc-500">
            <span>
              Showing {formatNumber(matrix.rows.length)} of {formatNumber(matrix.totalRows)}
            </span>
            {matrix.rows.length < matrix.totalRows ? (
              <button type="button" className={`${ghostButton} min-h-[34px]`} onClick={onMore}>
                Show more
              </button>
            ) : null}
          </div>
        </>
      )}
    </Section>
  );
}
