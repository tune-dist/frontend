'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type {
  FinanceReport,
  FinanceReportGroup,
  FinanceReportRow,
  FinanceReportSort,
  SortDir,
} from '@/lib/api/finance';
import { STORE_COLORS } from '@/lib/stream-analytics/colors';
import { formatCount, formatInr, formatMonth } from '@/lib/royalties/format';
import { cn } from '@/lib/class-names';
import { EmptyNote, fieldClass, ghostButton, Section, Segmented, Skeleton } from '@/components/analytics/stream/ui';
import { RowChange } from './finance-ui';

interface Column {
  sort: FinanceReportSort;
  label: string;
  numeric?: boolean;
  render: (row: FinanceReportRow) => ReactNode;
  title?: (row: FinanceReportRow) => string | undefined;
}

const NAMES: Record<FinanceReportGroup, string> = {
  track: 'Track',
  release: 'Release',
  artist: 'Artist',
  label: 'Label',
  store: 'Store',
  month: 'Royalty month',
};

const TEXT_SORTS: FinanceReportSort[] = ['label', 'release', 'artist', 'isrc', 'topStore'];

function StoreName({ name, storeKey }: { name?: string; storeKey?: string }) {
  if (!name) return <>–</>;
  return (
    <>
      <span
        className="mr-2 inline-block h-2 w-2 rounded-full align-[1px]"
        style={{ background: (storeKey && STORE_COLORS[storeKey]) || '#71717a' }}
        aria-hidden
      />
      {name}
    </>
  );
}

function columnsFor(group: FinanceReportGroup, storeKeyByLabel: Map<string, string>): Column[] {
  const top: Column = {
    sort: 'topStore',
    label: 'Top store',
    render: (r) => <StoreName name={r.topStore} storeKey={storeKeyByLabel.get(r.topStore ?? '')} />,
    title: (r) => r.topStore,
  };
  const tracks: Column = { sort: 'tracks', label: 'Tracks', numeric: true, render: (r) => formatCount(r.tracks) };

  if (group === 'track') {
    return [
      { sort: 'label', label: 'Track', render: (r) => r.label, title: (r) => r.label },
      { sort: 'release', label: 'Release', render: (r) => r.release, title: (r) => r.release },
      { sort: 'artist', label: 'Artist', render: (r) => r.artist, title: (r) => r.artist },
      { sort: 'isrc', label: 'ISRC', render: (r) => <span className="font-mono text-[12.5px]">{r.isrc}</span> },
      top,
    ];
  }
  if (group === 'store') {
    return [{ sort: 'label', label: 'Store', render: (r) => <StoreName name={r.label} storeKey={r.key} /> }, tracks];
  }
  if (group === 'month') {
    return [{ sort: 'label', label: 'Royalty month', render: (r) => formatMonth(r.key) }, tracks, top];
  }
  return [{ sort: 'label', label: NAMES[group], render: (r) => r.label, title: (r) => r.label }, tracks, top];
}

export function EarningsTable({
  report,
  group,
  sort,
  dir,
  q,
  busy,
  storeKeyByLabel,
  onGroup,
  onSort,
  onSearch,
  onPage,
  onExport,
}: {
  report?: FinanceReport;
  group: FinanceReportGroup;
  sort: FinanceReportSort;
  dir: SortDir;
  q: string;
  busy: boolean;
  storeKeyByLabel: Map<string, string>;
  onGroup: (group: FinanceReportGroup) => void;
  onSort: (sort: FinanceReportSort, dir: SortDir) => void;
  onSearch: (q: string) => void;
  onPage: (page: number) => void;
  onExport: () => Promise<void>;
}) {
  const [search, setSearch] = useState(q);
  const [exporting, setExporting] = useState(false);

  // Keep the box in sync when the URL changes elsewhere (reset, chart click, back button).
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => onSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, q, onSearch]);

  const showChange = !!report?.hasPrevious;
  const all: Column[] = [
    ...columnsFor(group, storeKeyByLabel),
    { sort: 'units', label: 'Streams', numeric: true, render: (r) => formatCount(r.units) },
    { sort: 'amount', label: 'Earnings', numeric: true, render: (r) => <b>{formatInr(r.amount)}</b> },
    { sort: 'share', label: 'Share', numeric: true, render: (r) => `${r.share.toFixed(1)}%` },
    ...(showChange
      ? [
          {
            sort: 'change' as const,
            label: 'vs previous',
            numeric: true,
            render: (r: FinanceReportRow) => <RowChange amount={r.amount} previous={r.previous} />,
          },
        ]
      : []),
  ];

  const clickSort = (column: Column) => {
    if (column.sort === sort) onSort(sort, dir === 'asc' ? 'desc' : 'asc');
    else onSort(column.sort, TEXT_SORTS.includes(column.sort) ? 'asc' : 'desc');
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await onExport();
    } finally {
      setExporting(false);
    }
  };

  return (
    <Section
      className="mb-4"
      title="Detailed Earnings"
      note="Sort any column, search, and export"
      busy={busy}
      actions={
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search track, release or ISRC"
            aria-label="Search earnings"
            maxLength={100}
            className={cn(fieldClass, 'w-full sm:w-60')}
          />
          <button type="button" className={ghostButton} onClick={exportCsv} disabled={exporting || !report?.totalRows}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Export CSV
          </button>
        </div>
      }
    >
      <Segmented
        className="mb-3"
        label="Group by"
        value={group}
        onChange={onGroup}
        options={[
          { value: 'track', label: 'Tracks' },
          { value: 'release', label: 'Releases' },
          { value: 'artist', label: 'Artists' },
          { value: 'label', label: 'Labels' },
          { value: 'store', label: 'Stores' },
          { value: 'month', label: 'Months' },
        ]}
      />
      {!report ? (
        <Skeleton className="h-72" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-[10px] border border-border">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr>
                  {all.map((column) => {
                    const active = column.sort === sort;
                    return (
                      <th
                        key={column.sort}
                        aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                        className={cn(
                          'whitespace-nowrap border-b border-border bg-zinc-900/50 p-0 text-xs font-bold text-zinc-500',
                          column.numeric ? 'text-end' : 'text-start',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => clickSort(column)}
                          className={cn('w-full px-2.5 py-2.5 hover:text-zinc-300', column.numeric ? 'text-end' : 'text-start')}
                        >
                          {column.label}
                          {active ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.key} className="group">
                    {all.map((column) => (
                      <td
                        key={column.sort}
                        title={column.title?.(row)}
                        className={cn(
                          'max-w-[22em] truncate border-b border-border px-2.5 py-2.5 group-hover:bg-zinc-900/50',
                          column.numeric && 'text-end tabular-nums',
                        )}
                      >
                        {column.render(row) ?? '–'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!report.rows.length ? (
              <EmptyNote>{q ? `Nothing matches “${q}”.` : 'No earnings in this period for these filters.'}</EmptyNote>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[13px] text-zinc-500">
            <span>
              {formatCount(report.totalRows)} rows · Page {report.page} of {report.pages}
            </span>
            <button
              type="button"
              className={`${ghostButton} min-h-[34px]`}
              disabled={report.page <= 1}
              onClick={() => onPage(report.page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className={`${ghostButton} min-h-[34px]`}
              disabled={report.page >= report.pages}
              onClick={() => onPage(report.page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </Section>
  );
}
