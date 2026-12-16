'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { ReportRow, StreamReport } from '@/lib/api/stream-analytics';
import { STORE_COLORS } from '@/lib/stream-analytics/colors';
import {
  formatDate,
  formatNumber,
  type ReportGroup,
  type ReportSort,
  type SortDir,
} from '@/lib/stream-analytics/state';
import { cn } from '@/lib/class-names';
import { ChangeText } from './kpi-cards';
import { EmptyNote, fieldClass, ghostButton, Section, Segmented, Skeleton } from './ui';

interface Column {
  sort: ReportSort;
  label: string;
  numeric?: boolean;
  render: (row: ReportRow) => ReactNode;
  title?: (row: ReportRow) => string | undefined;
}

const NAMES: Record<ReportGroup, string> = {
  track: 'Track',
  release: 'Release',
  dsp: 'Store',
  artist: 'Artist',
  language: 'Language',
  genre: 'Genre',
  date: 'Date',
};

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

function columnsFor(group: ReportGroup, storeKeyByLabel: Map<string, string>): Column[] {
  const top: Column = {
    sort: 'topStore',
    label: 'Top store',
    render: (r) => <StoreName name={r.topStore} storeKey={storeKeyByLabel.get(r.topStore ?? '')} />,
    title: (r) => r.topStore,
  };
  const tracks: Column = { sort: 'tracks', label: 'Tracks', numeric: true, render: (r) => formatNumber(r.tracks ?? 0) };
  const active: Column = {
    sort: 'activeDays',
    label: 'Active days',
    numeric: true,
    render: (r) => formatNumber(r.activeDays),
  };

  if (group === 'track') {
    return [
      { sort: 'label', label: 'Track', render: (r) => r.label, title: (r) => r.label },
      { sort: 'release', label: 'Release', render: (r) => r.release, title: (r) => r.release },
      { sort: 'artist', label: 'Artist', render: (r) => r.artist, title: (r) => r.artist },
      { sort: 'isrc', label: 'ISRC', render: (r) => <span className="font-mono text-[12.5px]">{r.isrc}</span> },
      top,
      active,
    ];
  }
  if (group === 'date') {
    return [{ sort: 'label', label: 'Date', render: (r) => formatDate(r.key) }, tracks, top];
  }
  if (group === 'dsp') {
    return [
      { sort: 'label', label: 'Store', render: (r) => <StoreName name={r.label} storeKey={r.key} /> },
      tracks,
      active,
    ];
  }
  return [{ sort: 'label', label: NAMES[group], render: (r) => r.label, title: (r) => r.label }, tracks, top, active];
}

const TEXT_SORTS: ReportSort[] = ['label', 'release', 'artist', 'isrc', 'topStore'];

export function ReportTable({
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
  report?: StreamReport;
  group: ReportGroup;
  sort: ReportSort;
  dir: SortDir;
  q: string;
  busy: boolean;
  storeKeyByLabel: Map<string, string>;
  onGroup: (group: ReportGroup) => void;
  onSort: (sort: ReportSort, dir: SortDir) => void;
  onSearch: (q: string) => void;
  onPage: (page: number) => void;
  onExport: () => Promise<void>;
}) {
  const [search, setSearch] = useState(q);
  const [exporting, setExporting] = useState(false);

  // Keep the box in sync when the URL changes elsewhere (reset, back button).
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => onSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, q, onSearch]);

  const columns = columnsFor(group, storeKeyByLabel);
  const showChange = !!report?.hasPrevious;
  const all: Column[] = [
    ...columns,
    { sort: 'streams', label: 'Streams', numeric: true, render: (r) => <b>{formatNumber(r.streams)}</b> },
    { sort: 'share', label: 'Share', numeric: true, render: (r) => `${r.share.toFixed(1)}%` },
    ...(showChange
      ? [
          {
            sort: 'change' as const,
            label: 'vs previous',
            numeric: true,
            render: (r: ReportRow) => <ChangeText current={r.streams} previous={r.previous} hasPrevious />,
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
      title="Detailed Report"
      note="Sort any column, search, and export"
      busy={busy}
      actions={
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search track, release or ISRC"
            aria-label="Search the report"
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
          { value: 'dsp', label: 'Stores' },
          { value: 'artist', label: 'Artists' },
          { value: 'language', label: 'Languages' },
          { value: 'genre', label: 'Genres' },
          { value: 'date', label: 'Daily' },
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
                          className={cn(
                            'w-full px-2.5 py-2.5 hover:text-zinc-300',
                            column.numeric ? 'text-end' : 'text-start',
                          )}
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
              <EmptyNote>{q ? `Nothing matches “${q}”.` : 'No streams in this period for these filters.'}</EmptyNote>
            ) : null}
          </div>
          <div className="mt-3 flex items-center justify-end gap-2 text-[13px] text-zinc-500">
            <span>
              {formatNumber(report.totalRows)} rows · Page {report.page} of {report.pages}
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
