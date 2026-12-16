'use client';

import { Activity, CalendarDays, Disc3, Store, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { StreamOverview } from '@/lib/api/stream-analytics';
import { colorFor } from '@/lib/stream-analytics/colors';
import { changeOf, formatNumber, plural } from '@/lib/stream-analytics/state';
import { Skeleton } from './ui';

function Kpi({
  label,
  icon: Icon,
  value,
  sub,
}: {
  label: string;
  icon: LucideIcon;
  value: ReactNode;
  sub: ReactNode;
}) {
  return (
    <div className="glass-card grid content-start gap-1.5 rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div className="flex items-center justify-between text-[13px] font-semibold text-muted-foreground">
        {label}
        <span className="grid h-8 w-8 place-content-center rounded-lg bg-violet-500/10 text-violet-500">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <b className="truncate text-[28px] font-extrabold leading-tight tabular-nums">{value}</b>
      <div className="text-[12.5px] text-zinc-500">{sub}</div>
    </div>
  );
}

export function ChangeText({
  current,
  previous,
  hasPrevious,
  long,
}: {
  current: number;
  previous: number;
  hasPrevious: boolean;
  long?: boolean;
}) {
  const change = changeOf(current, previous, hasPrevious);
  if (change.kind === 'no-history') return long ? <span>No earlier data to compare yet</span> : null;
  if (change.kind === 'none') return null;
  if (change.kind === 'new') return <span className="text-[12.5px] font-bold text-green-400">New</span>;
  const up = change.kind === 'up';
  return (
    <span>
      <span className={`text-[12.5px] font-bold ${up ? 'text-green-400' : 'text-red-400'}`}>
        {up ? '▲' : '▼'} {change.percent}
      </span>
      {long ? ' vs previous period' : null}
    </span>
  );
}

export function KpiCards({ overview }: { overview?: StreamOverview }) {
  if (!overview) {
    return (
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-xl" />
        ))}
      </div>
    );
  }

  const s = overview.summary;
  const noStreams = s.catalogTracks - s.tracksStreamed;
  const top = s.topStore;

  return (
    <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        label="Total Streams"
        icon={Activity}
        value={formatNumber(s.total)}
        sub={<ChangeText current={s.total} previous={s.previous} hasPrevious={s.hasPrevious} long />}
      />
      <Kpi
        label="Daily Average"
        icon={CalendarDays}
        value={formatNumber(s.dailyAverage)}
        sub={`Across ${plural(s.days, 'day')}`}
      />
      <Kpi
        label="Tracks Streamed"
        icon={Disc3}
        value={
          <>
            {formatNumber(s.tracksStreamed)}
            <span className="text-lg text-zinc-500"> / {formatNumber(s.catalogTracks)}</span>
          </>
        }
        sub={`${plural(noStreams, 'track')} with no streams`}
      />
      <Kpi
        label="Top Store"
        icon={Store}
        value={top?.label ?? '–'}
        sub={
          <>
            <div className="mb-1.5 mt-1 h-1.5 overflow-hidden rounded bg-zinc-900">
              <i
                className="block h-full"
                style={{ width: `${top?.share ?? 0}%`, background: top ? colorFor('dsp', top.key, 0) : undefined }}
              />
            </div>
            {formatNumber(top?.streams ?? 0)} streams · {Math.round(top?.share ?? 0)}% of total
          </>
        }
      />
    </div>
  );
}
