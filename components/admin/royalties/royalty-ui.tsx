'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/class-names';
import type { RoyaltyStatementStatus, UnmatchedReason } from '@/lib/api/royalties-admin';

const STATUS_STYLE: Record<RoyaltyStatementStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-amber-500/15 text-amber-300' },
  published: { label: 'Published', className: 'bg-emerald-500/15 text-emerald-300' },
  reverted: { label: 'Reverted', className: 'bg-zinc-500/20 text-zinc-300' },
};

export function StatusBadge({ status }: { status: RoyaltyStatementStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold', style.className)}>
      {style.label}
    </span>
  );
}

export const UNMATCHED_REASON_LABELS: Record<UnmatchedReason, string> = {
  no_release: 'No release has this ISRC',
  many_owners: 'ISRC is on releases of more than one user',
  owner_missing: "Release owner's account no longer exists",
};

export function StatTile({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: 'good' | 'warn';
}) {
  return (
    <div className="rounded-xl bg-zinc-900/70 px-4 py-3">
      <div className="text-xs font-semibold text-muted-foreground">{label}</div>
      <div
        className={cn(
          'mt-0.5 truncate text-xl font-extrabold tabular-nums',
          tone === 'good' && 'text-emerald-400',
          tone === 'warn' && 'text-amber-300',
        )}
      >
        {value}
      </div>
      {note ? <div className="mt-0.5 text-xs text-zinc-500">{note}</div> : null}
    </div>
  );
}

/** Callout for checks an admin should read before publishing. */
export function Notice({
  tone = 'warn',
  title,
  children,
}: {
  tone?: 'warn' | 'info' | 'danger';
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn(
        'rounded-xl border px-4 py-3 text-sm',
        tone === 'warn' && 'border-amber-500/30 bg-amber-500/10 text-amber-100',
        tone === 'info' && 'border-border bg-zinc-900/60 text-zinc-300',
        tone === 'danger' && 'border-red-500/40 bg-red-500/10 text-red-100',
      )}
    >
      <div className="font-bold">{title}</div>
      {children ? <div className="mt-1 leading-relaxed opacity-90">{children}</div> : null}
    </div>
  );
}

/** Small right-aligned numeric table used on the statement page. */
export function MiniTable({
  head,
  rows,
  empty = 'Nothing here.',
  numericFrom = 1,
}: {
  head: string[];
  rows: ReactNode[][];
  empty?: string;
  /** Columns from this index on are right-aligned numbers. */
  numericFrom?: number;
}) {
  if (!rows.length) return <p className="py-4 text-sm text-zinc-500">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={cn(
                  'whitespace-nowrap border-b border-border bg-zinc-900/50 px-3 py-2 text-xs font-bold text-zinc-500',
                  i >= numericFrom ? 'text-right' : 'text-left',
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r} className="hover:bg-zinc-900/40">
              {cells.map((cell, i) => (
                <td
                  key={i}
                  className={cn(
                    'max-w-[22em] truncate border-b border-border px-3 py-2 last-of-type:border-b-0',
                    i >= numericFrom && 'text-right tabular-nums',
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
