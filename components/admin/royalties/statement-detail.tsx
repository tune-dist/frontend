'use client';

import { useEffect, useState } from 'react';
import { EmptyNote, Section, Segmented, Skeleton, fieldClass, ghostButton } from '@/components/analytics/stream/ui';
import { cn } from '@/lib/class-names';
import {
  useRoyaltyLines,
  useRoyaltyStatement,
  type RoyaltyLineFilter,
  type RoyaltyStatementDetail,
} from '@/lib/api/royalties-admin';
import {
  formatCount,
  formatInr,
  formatInrExact,
  formatMonth,
  formatPeriod,
  percentOf,
} from '@/lib/royalties/format';
import { StatementActions } from './statement-actions';
import { MiniTable, Notice, StatTile, StatusBadge, UNMATCHED_REASON_LABELS } from './royalty-ui';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function StatementDetail({ id, onDiscarded }: { id: string; onDiscarded: () => void }) {
  const query = useRoyaltyStatement(id);

  if (query.isPending) {
    return (
      <Section title="Statement">
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      </Section>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Section title="Statement">
        <EmptyNote>This statement could not be loaded. It may have been discarded.</EmptyNote>
      </Section>
    );
  }
  return <Loaded statement={query.data} onDiscarded={onDiscarded} />;
}

function Loaded({ statement: s, onDiscarded }: { statement: RoyaltyStatementDetail; onDiscarded: () => void }) {
  const draft = s.status === 'draft';
  return (
    <Section
      title={
        <span className="flex flex-wrap items-center gap-3">
          {formatPeriod(s.periodFrom, s.periodTo)} <StatusBadge status={s.status} />
        </span>
      }
      note={
        <>
          {s.fileName}
          {s.createdAt ? ` · uploaded ${dateTime.format(new Date(s.createdAt))}` : ''}
          {s.publishedAt ? ` · published ${dateTime.format(new Date(s.publishedAt))}` : ''}
          {s.revertedAt ? ` · reverted ${dateTime.format(new Date(s.revertedAt))}` : ''}
        </>
      }
      actions={<StatementActions statement={s} onDiscarded={onDiscarded} />}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total royalty" value={formatInr(s.amount)} note={`${formatCount(s.lineCount)} lines · ${formatCount(s.units)} streams`} />
        <StatTile
          label="Matched to a release"
          value={formatInr(s.matchedAmount)}
          note={`${percentOf(s.matchedLines, s.lineCount)} of lines`}
          tone="good"
        />
        <StatTile
          label="No owner yet"
          value={formatInr(s.unmatchedAmount)}
          note={`${formatCount(s.unmatchedLines)} lines held`}
          tone={s.unmatchedLines ? 'warn' : undefined}
        />
        <StatTile
          label="Artists’ share"
          value={draft ? 'On publish' : formatInr(s.userAmount)}
          note={draft ? 'Set by each artist’s plan' : `${s.byOwner.length} artists`}
        />
      </div>

      <div className="mt-4 space-y-3">
        {s.status === 'reverted' ? (
          <Notice tone="info" title="Reverted: not counted in anyone’s earnings">
            Reason: {s.revertReason}
          </Notice>
        ) : null}
        {draft && s.overlapLines > 0 ? (
          <Notice tone="danger" title={`${s.overlapLines} lines are already in a published statement`}>
            Same ISRC, store and royalty month. If this file was uploaded by mistake, discard it. Publishing asks you to
            confirm before counting them again.
          </Notice>
        ) : null}
        {draft && s.unknownStores.length ? (
          <Notice title="Stores we don’t recognise">
            {s.unknownStores.join(', ')}. They are imported under these names; check the spelling in the file.
          </Notice>
        ) : null}
        {draft && s.duplicateKeys > 0 ? (
          <Notice title={`${s.duplicateKeys} repeated lines`}>
            The file has the same ISRC, store and month more than once. All of them will count.
          </Notice>
        ) : null}
        {draft && s.invalidIsrcLines > 0 ? (
          <Notice title={`${s.invalidIsrcLines} lines with an unusual ISRC`}>
            They are not 12 letters and digits, so they can’t match a release and will be held.
          </Notice>
        ) : null}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold">By royalty month</h3>
          <MiniTable
            head={['Month', 'Lines', 'Streams', 'Royalty']}
            rows={s.byMonth.map((m) => [formatMonth(m.month), formatCount(m.lines), formatCount(m.units), formatInr(m.amount)])}
          />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">By store</h3>
          <MiniTable
            head={['Store', 'Lines', 'Streams', 'Royalty']}
            rows={s.byStore.map((r) => [r.storeLabel, formatCount(r.lines), formatCount(r.units), formatInr(r.amount)])}
          />
        </div>
      </div>

      <div className="mt-5">
        <h3 className="mb-2 text-sm font-bold">Who gets paid</h3>
        <MiniTable
          head={['Artist account', 'Email', 'Lines', 'Royalty', draft ? 'Their share' : 'Their share (fixed)']}
          numericFrom={2}
          empty="No line matched a release."
          rows={s.byOwner.map((o) => [
            o.fullName ?? 'Account not found',
            <span key="e" className="text-zinc-400">{o.email ?? '—'}</span>,
            formatCount(o.lines),
            formatInr(o.amount),
            draft ? <span key="s" className="text-zinc-500">On publish</span> : formatInr(o.userAmount),
          ])}
        />
      </div>

      {s.unmatched.length ? (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-bold">ISRCs with no owner</h3>
          <MiniTable
            head={['ISRC', 'Song', 'Artist on file', 'Why', 'Lines', 'Royalty']}
            numericFrom={4}
            rows={s.unmatched.map((u) => [
              <span key="i" className="font-mono text-xs">{u.isrc}</span>,
              u.songName ?? '—',
              u.artistName ?? '—',
              <span key="w" className="text-amber-300">{UNMATCHED_REASON_LABELS[u.reason]}</span>,
              formatCount(u.lines),
              formatInr(u.amount),
            ])}
          />
        </div>
      ) : null}

      <StatementLines statement={s} />
    </Section>
  );
}

const FILTERS: Array<{ value: RoyaltyLineFilter; label: string }> = [
  { value: 'all', label: 'All lines' },
  { value: 'matched', label: 'Matched' },
  { value: 'unmatched', label: 'No owner' },
];

function StatementLines({ statement }: { statement: RoyaltyStatementDetail }) {
  const [filter, setFilter] = useState<RoyaltyLineFilter>('all');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const lines = useRoyaltyLines(statement.id, page, filter, q);
  const data = lines.data;
  const showShare = statement.status !== 'draft';

  return (
    <div className="mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold">Lines</h3>
        <div className="flex flex-wrap gap-2">
          <Segmented
            label="Show lines"
            value={filter}
            options={FILTERS}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
          />
          <input
            type="search"
            className={cn(fieldClass, 'w-64')}
            placeholder="Search ISRC, song, artist, label"
            aria-label="Search lines"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className={cn('transition-opacity', lines.isFetching && lines.isPlaceholderData && 'opacity-60')}>
        {lines.isPending ? (
          <Skeleton className="h-40" />
        ) : (
          <MiniTable
            head={[
              'Line',
              'Store',
              'Month',
              'Song',
              'Album',
              'Artist on file',
              'Label',
              'ISRC',
              'Streams',
              'Royalty',
              ...(showShare ? ['Share', 'Artist gets'] : []),
            ]}
            numericFrom={8}
            empty={q ? 'No lines match your search.' : 'No lines.'}
            rows={(data?.items ?? []).map((l) => [
              l.lineNumber,
              l.storeLabel,
              formatMonth(l.month),
              l.songName ?? '—',
              l.albumName ?? '—',
              l.artistName ?? '—',
              l.labelName ?? '—',
              <span key="i" className={cn('font-mono text-xs', !l.ownerUserId && 'text-amber-300')} title={l.unmatchedReason ? UNMATCHED_REASON_LABELS[l.unmatchedReason] : undefined}>
                {l.isrc}
              </span>,
              formatCount(l.units),
              formatInrExact(l.amount),
              ...(showShare
                ? [
                    l.keepPercent === null ? '—' : `${l.keepPercent}%`,
                    l.userAmount === null ? <span key="h" className="text-amber-300">Held</span> : formatInrExact(l.userAmount),
                  ]
                : []),
            ])}
          />
        )}
      </div>

      {data && data.totalPages > 1 ? (
        <div className="mt-3 flex items-center justify-end gap-2 text-sm text-zinc-500">
          <span>
            {formatCount(data.total)} lines · Page {data.page} of {data.totalPages}
          </span>
          <button type="button" className={ghostButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <button
            type="button"
            className={ghostButton}
            disabled={page >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
