'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Small pieces shared by the Finance page. */

export function Kpi({
  label,
  icon: Icon,
  value,
  sub,
  title,
}: {
  label: string;
  icon: LucideIcon;
  value: ReactNode;
  sub: ReactNode;
  title?: string;
}) {
  return (
    <div className="glass-card grid min-w-0 content-start gap-1.5 rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div className="flex items-center justify-between text-[13px] font-semibold text-muted-foreground">
        {label}
        <span className="grid h-8 w-8 place-content-center rounded-lg bg-violet-500/10 text-violet-500">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <b className="truncate text-[26px] font-extrabold leading-tight tabular-nums" title={title}>
        {value}
      </b>
      <div className="text-[12.5px] text-zinc-500">{sub}</div>
    </div>
  );
}

/** ▲ 12.5% / ▼ 3.0% from a server-computed change; "New" when there was nothing before. */
export function ChangeBadge({
  change,
  amount,
  previous,
  hasPrevious,
  long,
}: {
  change: number | null;
  amount: number;
  previous: number | null;
  hasPrevious: boolean;
  long?: boolean;
}) {
  if (!hasPrevious || previous === null) {
    return long ? <span>No earlier months to compare yet</span> : null;
  }
  if (change === null) {
    return amount > 0 ? <span className="text-[12.5px] font-bold text-green-400">New</span> : null;
  }
  const up = change >= 0;
  return (
    <span>
      <span className={`text-[12.5px] font-bold ${up ? 'text-green-400' : 'text-red-400'}`}>
        {up ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
      </span>
      {long ? ' vs previous period' : null}
    </span>
  );
}

/** Change between two amounts, for table rows. */
export function RowChange({ amount, previous }: { amount: number; previous: number }) {
  if (!previous) {
    return amount > 0 ? <span className="text-[12.5px] font-bold text-green-400">New</span> : <>–</>;
  }
  const change = ((amount - previous) / Math.abs(previous)) * 100;
  return <ChangeBadge change={change} amount={amount} previous={previous} hasPrevious />;
}

export function Meter({ percent, color }: { percent: number; color?: string }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-1.5 overflow-hidden rounded bg-zinc-900" role="presentation">
      <i className="block h-full rounded" style={{ width: `${width}%`, background: color ?? '#8b5cf6' }} />
    </div>
  );
}

/** Minimum balance for a payment request. */
export const MIN_PAYOUT = 1000;
